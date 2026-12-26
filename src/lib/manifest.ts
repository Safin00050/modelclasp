import { canonicalJson, sha256Hex, signHmacHex as signHmac } from "./hmac";
import { attestHuggingFaceUrl } from "./primus";
import { primusCredentials } from "./secrets";
import {
  compactModelUrl,
  evaluateCompliance,
  inspectModel,
  normalizeModelId,
  saveReceipt,
  scoreModel,
  formatDhakaTime,
} from "./provenance";
import type {
  ComparisonVerdict,
  DossierKind,
  ManifestCategory,
  ManifestFile,
  ModelManifest,
  ModelSnapshot,
  ModelclaspReceiptPayload,
  SignedModelclaspReceipt,
  SourceProofRecord,
} from "./types";

const WEIGHT_EXT = [".safetensors", ".bin", ".gguf", ".pt", ".pth", ".onnx", ".h5", ".msgpack", ".ckpt", ".npz", ".tflite", ".pkl"];
const DOC_NAMES = ["readme", "license", "licence", "notice", "usage", "citation", "authors"];

export function categorizeFile(filePath: string): ManifestCategory {
  const lower = filePath.toLowerCase();
  const base = lower.split("/").pop() || lower;
  if (WEIGHT_EXT.some((ext) => base.endsWith(ext))) return "weights";
  if (base.endsWith(".safetensors.index.json")) return "weights";
  if (DOC_NAMES.some((name) => base.startsWith(name)) || base.endsWith(".md") || base.endsWith(".txt") && !base.includes("vocab") && !base.includes("merges")) return "docs";
  if (/\.(png|jpe?g|gif|svg|webp|pdf|mp4)$/.test(base) || lower.startsWith("figures/") || lower.startsWith("assets/") || lower.startsWith("images/")) return "docs";
  if (base === ".gitattributes") return "other";
  if (/\.(json|py|model|tiktoken|jinja|yaml|yml|txt)$/.test(base) || base.includes("tokenizer") || base.includes("vocab") || base.includes("merges")) return "configs";
  return "other";
}

function encodedId(modelId: string): string {
  return modelId.split("/").map((part) => encodeURIComponent(part)).join("/");
}

async function fetchJsonSafe(url: string): Promise<{ status: number; json: unknown }> {
  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": "ModelclaspProvenance/1.0" },
      cache: "no-store",
    });
    const text = await res.text();
    let json: unknown = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    return { status: res.status, json };
  } catch {
    return { status: 0, json: null };
  }
}

export async function fetchManifest(modelIdInput: string, revision: string): Promise<ModelManifest> {
  const modelId = normalizeModelId(modelIdInput);
  const rev = revision && /^[0-9a-f]{7,64}$/i.test(revision) ? revision : "main";
  let raw: Array<Record<string, unknown>> = [];
  let source: "tree" | "siblings" = "tree";
  const tree = await fetchJsonSafe("https://huggingface.co/api/models/" + encodedId(modelId) + "/tree/" + rev + "?recursive=true");
  if (tree.status === 200 && Array.isArray(tree.json)) {
    raw = (tree.json as Array<Record<string, unknown>>).filter((item) => item && item.type === "file");
  } else {
    source = "siblings";
    const detail = await fetchJsonSafe("https://huggingface.co/api/models/" + encodedId(modelId));
    const siblings = detail.json && typeof detail.json === "object" ? (detail.json as Record<string, unknown>).siblings : null;
    if (Array.isArray(siblings)) {
      raw = siblings.map((item) => ({ path: (item as Record<string, unknown>).rfilename, size: 0, oid: "" }));
    }
  }

  const files: ManifestFile[] = raw
    .map((item) => {
      const p = String(item.path || "");
      const lfs = item.lfs && typeof item.lfs === "object" ? (item.lfs as Record<string, unknown>) : null;
      const size = Number(lfs?.size ?? item.size ?? 0) || 0;
      return { path: p, size, category: categorizeFile(p), oid: String(lfs?.oid ?? item.oid ?? "") };
    })
    .filter((item) => item.path)
    .sort((a, b) => a.path.localeCompare(b.path));

  const categories: Record<ManifestCategory, { count: number; bytes: number }> = {
    weights: { count: 0, bytes: 0 },
    configs: { count: 0, bytes: 0 },
    docs: { count: 0, bytes: 0 },
    other: { count: 0, bytes: 0 },
  };
  let totalBytes = 0;
  let safetensorsShardCount = 0;
  for (const file of files) {
    categories[file.category].count += 1;
    categories[file.category].bytes += file.size;
    totalBytes += file.size;
    if (file.path.toLowerCase().endsWith(".safetensors")) safetensorsShardCount += 1;
  }

  return {
    revision: rev,
    fileCount: files.length,
    totalBytes,
    safetensorsShardCount,
    categories,
    files,
    manifestSha256: sha256Hex(canonicalJson(files.map((f) => [f.path, f.size, f.oid]))),
    source,
  };
}

export interface InspectedWithManifest {
  model: ModelSnapshot;
  manifest: ModelManifest;
  compactText: string;
  compactStatus: number;
}

export async function inspectWithManifest(modelIdInput: string): Promise<InspectedWithManifest> {
  const inspected = await inspectModel(modelIdInput);
  const manifest = await fetchManifest(inspected.model.modelId, inspected.model.commitSha);
  return { model: inspected.model, manifest, compactText: inspected.compactText, compactStatus: inspected.compactStatus };
}

function generateReceiptId(prefix: string): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const bytes = new Uint8Array(3);
  crypto.getRandomValues(bytes);
  const rand = Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
  return prefix + y + m + d + rand;
}

async function sourceFor(modelId: string, inspected: InspectedWithManifest): Promise<{ model: ModelSnapshot; source: SourceProofRecord }> {
  const creds = primusCredentials();
  const normalized = normalizeModelId(modelId);
  if (creds.live) {
    const attested = await attestHuggingFaceUrl(compactModelUrl(normalized));
    const revealed = attested.revealedJson && typeof attested.revealedJson === "object" ? (attested.revealedJson as Record<string, unknown>) : {};
    const model: ModelSnapshot = {
      ...inspected.model,
      commitSha: String(revealed.sha || inspected.model.commitSha),
      downloads: Number(revealed.downloads ?? inspected.model.downloads),
      likes: Number(revealed.likes ?? inspected.model.likes),
    };
    return { model, source: attested.proof };
  }
  return {
    model: inspected.model,
    source: {
      sourceLabel: "Hugging Face Hub",
      url: compactModelUrl(normalized),
      fetchedAt: new Date().toISOString(),
      httpStatus: inspected.compactStatus,
      responseSha256: sha256Hex(inspected.compactText),
      mode: "preview",
      primusVerified: false,
    },
  };
}

async function sign(payload: ModelclaspReceiptPayload): Promise<SignedModelclaspReceipt> {
  const payloadSha256 = sha256Hex(canonicalJson(payload));
  const hmacSignature = signHmac(payloadSha256);
  const receipt = { payload, payloadSha256, hmacSignature };
  await saveReceipt(receipt);
  return receipt;
}


export function buildVerdict(a: ModelSnapshot, b: ModelSnapshot, ma: ModelManifest, mb: ModelManifest): ComparisonVerdict {
  let licenseVerdict: string;
  if (a.licenseKind === b.licenseKind) {
    licenseVerdict = "Both releases carry the same license class: " + a.licenseLabel + " and " + b.licenseLabel + ".";
  } else if (a.licenseKind === "permissive" && b.licenseKind !== "permissive") {
    licenseVerdict = a.displayName + " uses a permissive " + a.licenseLabel + ", while " + b.displayName + " uses " + b.licenseLabel + ".";
  } else if (b.licenseKind === "permissive" && a.licenseKind !== "permissive") {
    licenseVerdict = b.displayName + " uses a permissive " + b.licenseLabel + ", while " + a.displayName + " uses " + a.licenseLabel + ".";
  } else {
    licenseVerdict = a.displayName + " is published under " + a.licenseLabel + " and " + b.displayName + " under " + b.licenseLabel + ".";
  }

  const aOpen = a.gated === false;
  const bOpen = b.gated === false;
  let accessVerdict: string;
  if (aOpen && bOpen) accessVerdict = "Both repositories are openly downloadable without an access request.";
  else if (!aOpen && !bOpen) accessVerdict = "Both repositories require an approved access request before download.";
  else if (aOpen) accessVerdict = a.displayName + " is openly downloadable, while " + b.displayName + " is gated behind an access request.";
  else accessVerdict = b.displayName + " is openly downloadable, while " + a.displayName + " is gated behind an access request.";

  let adoptionLeader: string;
  if (a.downloads === b.downloads) adoptionLeader = "Both models recorded the same number of downloads in the last 30 days.";
  else {
    const [lead, trail] = a.downloads > b.downloads ? [a, b] : [b, a];
    const ratio = trail.downloads > 0 ? lead.downloads / trail.downloads : 0;
    adoptionLeader =
      lead.displayName + " leads 30 day adoption with " + lead.downloads.toLocaleString("en-US") + " downloads against " +
      trail.downloads.toLocaleString("en-US") + (ratio >= 1.05 ? ", about " + ratio.toFixed(1) + " times more." : ".");
  }

  let weightFormatVerdict: string;
  if (ma.safetensorsShardCount > 0 && mb.safetensorsShardCount > 0) {
    weightFormatVerdict = "Both repositories publish Safetensors weights: " + ma.safetensorsShardCount + " shards for " + a.displayName + " and " + mb.safetensorsShardCount + " for " + b.displayName + ".";
  } else if (ma.safetensorsShardCount > 0) {
    weightFormatVerdict = a.displayName + " publishes Safetensors weights, while " + b.displayName + " does not list Safetensors shards.";
  } else if (mb.safetensorsShardCount > 0) {
    weightFormatVerdict = b.displayName + " publishes Safetensors weights, while " + a.displayName + " does not list Safetensors shards.";
  } else {
    weightFormatVerdict = "Neither repository lists Safetensors weight shards.";
  }
  return { licenseVerdict, accessVerdict, adoptionLeader, weightFormatVerdict };
}

export async function sealDossier(input: {
  kind: DossierKind;
  modelId: string;
  counterpartId?: string;
}): Promise<SignedModelclaspReceipt> {
  const creds = primusCredentials();
  const mode: "live" | "preview" = creds.live ? "live" : "preview";
  const issuedAt = new Date().toISOString();

  if (input.kind === "comparison") {
    const counterpartId = String(input.counterpartId || "").trim();
    if (!counterpartId) throw new Error("Choose a second model before sealing a comparison.");
    const [ia, ib] = await Promise.all([inspectWithManifest(input.modelId), inspectWithManifest(counterpartId)]);
    const [sa, sb] = await Promise.all([sourceFor(input.modelId, ia), sourceFor(counterpartId, ib)]);
    const score = scoreModel(sa.model);
    const payload: ModelclaspReceiptPayload = {
      id: generateReceiptId("MCB"),
      version: "1.0",
      mode,
      attestationModeLabel: mode === "live" ? "Primus zkTLS Attestation" : "Preview Mode Dossier",
      issuedAt,
      issuedAtLabel: formatDhakaTime(issuedAt),
      model: sa.model,
      score,
      compliance: evaluateCompliance(sa.model, score, "commercial", 10000),
      source: sa.source,
      dossierKind: "comparison",
      dossierKindLabel: "Dual Model Comparison Proof",
      manifest: ia.manifest,
      counterpart: sb.model,
      counterpartManifest: ib.manifest,
      counterpartSource: sb.source,
      verdict: buildVerdict(sa.model, sb.model, ia.manifest, ib.manifest),
    };
    return await sign(payload);
  }

  const inspected = await inspectWithManifest(input.modelId);
  const sealed = await sourceFor(input.modelId, inspected);
  const score = scoreModel(sealed.model);
  const payload: ModelclaspReceiptPayload = {
    id: generateReceiptId("MCM"),
    version: "1.0",
    mode,
    attestationModeLabel: mode === "live" ? "Primus zkTLS Attestation" : "Preview Mode Dossier",
    issuedAt,
    issuedAtLabel: formatDhakaTime(issuedAt),
    model: sealed.model,
    score,
    compliance: evaluateCompliance(sealed.model, score, "commercial", 10000),
    source: sealed.source,
    dossierKind: "mbom",
    dossierKindLabel: "AI Bill of Materials Dossier",
    manifest: inspected.manifest,
  };
  return await sign(payload);
}
