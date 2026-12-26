import crypto from "crypto";
import fs from "fs";
import path from "path";
import { canonicalJson, sha256Hex, signHmacHex, verifyHmacHex } from "./hmac";
import { attestHuggingFaceUrl, verifyPrimusRecord } from "./primus";
import { primusCredentials } from "./secrets";
import type {
  Clearance,
  ComplianceResult,
  DeploymentContext,
  LedgerEntry,
  LicenseKind,
  ModelSnapshot,
  ModelclaspReceiptPayload,
  ProvenanceScore,
  SignedModelclaspReceipt,
  SourceProofRecord,
} from "./types";

export const PRESETS = [
  { modelId: "deepseek-ai/DeepSeek-R1", displayName: "DeepSeek R1", organizationLabel: "DeepSeek", architecture: "Reasoning Mixture" },
  { modelId: "meta-llama/Llama-3.1-8B-Instruct", displayName: "Llama 3.1 8B Instruct", organizationLabel: "Meta", architecture: "Dense Transformer" },
  { modelId: "Qwen/Qwen2.5-72B-Instruct", displayName: "Qwen 2.5 72B Instruct", organizationLabel: "Qwen", architecture: "Dense Transformer" },
  { modelId: "mistralai/Mistral-7B-Instruct-v0.3", displayName: "Mistral 7B Instruct v0.3", organizationLabel: "Mistral AI", architecture: "Dense Transformer" },
  { modelId: "google/gemma-2-9b-it", displayName: "Gemma 2 9B IT", organizationLabel: "Google", architecture: "Dense Transformer" },
  { modelId: "microsoft/phi-4", displayName: "Phi 4", organizationLabel: "Microsoft", architecture: "Dense Transformer" },
] as const;

const ORG_LABELS: Record<string, string> = {
  "deepseek-ai": "DeepSeek",
  "meta-llama": "Meta",
  Qwen: "Qwen",
  mistralai: "Mistral AI",
  google: "Google",
  microsoft: "Microsoft",
  openai: "OpenAI",
  "black-forest-labs": "Black Forest Labs",
};

const NAME_LABELS: Record<string, string> = Object.fromEntries(
  PRESETS.map((item) => [item.modelId, item.displayName])
);

export const CONTEXT_LABELS: Record<DeploymentContext, string> = {
  commercial: "Commercial SaaS",
  agent: "Autonomous Web3 Agent",
  finance: "Regulated Finance",
  research: "Open Academic Research",
};

const STORE_PATH = path.join(process.cwd(), "data", "receipts.json");
const BLOB_PREFIX = "modelclasp/receipts/";

type StoreShape = Record<string, SignedModelclaspReceipt>;

const globalScope = globalThis as unknown as { modelclaspReceiptMemory?: StoreShape };
globalScope.modelclaspReceiptMemory ??= {};
const memoryStore: StoreShape = globalScope.modelclaspReceiptMemory;

function blobEnabled(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

function blobPath(id: string): string {
  return BLOB_PREFIX + id + ".json";
}

function readStore(): StoreShape {
  try {
    const raw = fs.readFileSync(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as StoreShape;
    return { ...parsed, ...memoryStore };
  } catch {
    return { ...memoryStore };
  }
}

function writeStore(store: StoreShape): void {
  Object.assign(memoryStore, store);
  try {
    fs.mkdirSync(path.dirname(STORE_PATH), { recursive: true });
    fs.writeFileSync(STORE_PATH, JSON.stringify(store), "utf8");
  } catch {
    // memory store remains available if disk is read only
  }
}

export async function saveReceipt(receipt: SignedModelclaspReceipt): Promise<void> {
  const store = readStore();
  store[receipt.payload.id] = receipt;
  writeStore(store);
  if (blobEnabled()) {
    const { put } = await import("@vercel/blob");
    await put(blobPath(receipt.payload.id), JSON.stringify(receipt), {
      access: "private",
      contentType: "application/json",
      addRandomSuffix: false,
      allowOverwrite: true,
      cacheControlMaxAge: 60,
    });
  }
}

export async function getReceipt(id: string): Promise<SignedModelclaspReceipt | null> {
  if (!/^[A-Za-z0-9]{6,40}$/.test(id)) return null;
  const store = readStore();
  if (store[id]) return store[id];
  if (!blobEnabled()) return null;
  try {
    const { get } = await import("@vercel/blob");
    const result = await get(blobPath(id), { access: "private", useCache: false });
    if (!result || result.statusCode !== 200 || !result.stream) return null;
    const text = await new Response(result.stream).text();
    const receipt = JSON.parse(text) as SignedModelclaspReceipt;
    memoryStore[id] = receipt;
    return receipt;
  } catch {
    return null;
  }
}

async function readAllReceipts(): Promise<SignedModelclaspReceipt[]> {
  const store: StoreShape = { ...readStore() };
  if (blobEnabled()) {
    try {
      const { list } = await import("@vercel/blob");
      const listed = await list({ prefix: BLOB_PREFIX, limit: 100 });
      const missing = listed.blobs
        .map((b) => b.pathname.slice(BLOB_PREFIX.length).replace(/\.json$/, ""))
        .filter((id) => !store[id]);
      const fetched = await Promise.all(missing.map((id) => getReceipt(id)));
      for (const receipt of fetched) if (receipt) store[receipt.payload.id] = receipt;
    } catch {
      // fall back to the local store
    }
  }
  return Object.values(store);
}

export async function listLedger(limit = 8): Promise<LedgerEntry[]> {
  const store = await readAllReceipts();
  return store
    .sort((a, b) => b.payload.issuedAt.localeCompare(a.payload.issuedAt))
    .slice(0, limit)
    .map((receipt) => ({
      id: receipt.payload.id,
      displayName: receipt.payload.model.displayName,
      organizationLabel: receipt.payload.model.organizationLabel,
      score: receipt.payload.score.total,
      clearance: receipt.payload.compliance.clearance,
      licenseLabel: receipt.payload.model.licenseLabel,
      issuedAtLabel: receipt.payload.issuedAtLabel,
      modeLabel: receipt.payload.attestationModeLabel,
    }));
}

export function compactModelUrl(modelId: string): string {
  const encoded = modelId
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
  return "https://huggingface.co/api/models/" + encoded;
}

export function detailModelUrl(modelId: string): string {
  const encoded = modelId
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
  return "https://huggingface.co/api/models/" + encoded;
}

export function normalizeModelId(input: string): string {
  let value = input.trim();
  value = value.replace(/^https?:\/\/(www\.)?huggingface\.co\//i, "");
  value = value.replace(/^models\//i, "");
  value = value.split("?")[0].split("#")[0];
  value = value.replace(/\/+$/, "");
  if (!/^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/.test(value) && !/^[A-Za-z0-9._-]+$/.test(value)) {
    throw new Error("Enter a public Hugging Face model ID in the form owner and model name.");
  }
  if (value.includes("..")) {
    throw new Error("That model ID is not valid.");
  }
  return value;
}

function humanizeToken(value: string): string {
  return value
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function titleCaseWords(value: string): string {
  return humanizeToken(value)
    .split(" ")
    .filter(Boolean)
    .map((word) => {
      if (/^[A-Z0-9.]+$/.test(word) && word.length <= 6) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
}

export function displayNameFor(modelId: string): { displayName: string; organization: string; organizationLabel: string } {
  const parts = modelId.split("/");
  const organization = parts.length === 2 ? parts[0] : "Community";
  const repo = parts.length === 2 ? parts[1] : parts[0];
  const known = NAME_LABELS[modelId];
  const organizationLabel = ORG_LABELS[organization] || titleCaseWords(organization);
  const displayName = known || titleCaseWords(repo.replace(/\./g, " "));
  return { displayName, organization, organizationLabel };
}

function licenseFrom(tags: string[], cardLicense: string | null, cardLicenseName: string | null): {
  licenseId: string;
  licenseLabel: string;
  licenseKind: LicenseKind;
} {
  const tagLicense = tags.find((tag) => tag.startsWith("license:"))?.slice("license:".length) || "";
  const licenseId = (cardLicense || tagLicense || "").toLowerCase();
  const licenseName = (cardLicenseName || "").toLowerCase();

  const permissive = new Set(["mit", "apache-2.0", "apache-2.0-license", "bsd", "bsd-2-clause", "bsd-3-clause", "cc0-1.0", "unlicense", "isc"]);
  if (permissive.has(licenseId)) {
    const label =
      licenseId === "mit" ? "MIT License" :
      licenseId.startsWith("apache") ? "Apache 2.0" :
      licenseId.startsWith("bsd") ? "BSD License" :
      licenseId.startsWith("cc0") ? "CC0 Public Domain" :
      titleCaseWords(licenseId);
    return { licenseId, licenseLabel: label, licenseKind: "permissive" };
  }
  if (licenseId.includes("llama")) {
    return { licenseId, licenseLabel: licenseId.includes("3.1") || licenseId.includes("3-1") ? "Llama 3.1 Community" : "Llama Community License", licenseKind: "community" };
  }
  if (licenseId.includes("gemma")) {
    return { licenseId, licenseLabel: "Gemma License", licenseKind: "community" };
  }
  if (licenseId === "other" && licenseName.includes("qwen")) {
    return { licenseId: "qwen", licenseLabel: "Qwen License", licenseKind: "community" };
  }
  if (licenseName.includes("qwen") || licenseId.includes("qwen")) {
    return { licenseId: licenseId || "qwen", licenseLabel: "Qwen License", licenseKind: "community" };
  }
  if (licenseId.includes("cc-by-nc") || licenseId.includes("noncommercial") || licenseName.includes("noncommercial")) {
    return { licenseId, licenseLabel: "Noncommercial License", licenseKind: "restricted" };
  }
  if (!licenseId) {
    return { licenseId: "", licenseLabel: "License Not Declared", licenseKind: "unknown" };
  }
  if (licenseId === "other") {
    return { licenseId, licenseLabel: licenseName ? titleCaseWords(licenseName) + " License" : "Custom License", licenseKind: "community" };
  }
  return { licenseId, licenseLabel: titleCaseWords(licenseId) + " License", licenseKind: "community" };
}

function gatedLabel(gated: boolean | string): string {
  if (gated === false || gated === "false") return "Open Access";
  if (gated === "auto") return "Automatic Access Gate";
  if (gated === "manual" || gated === true) return "Manual Access Gate";
  return "Access Gate Unknown";
}

function formatCount(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}

function formatParameters(total: number | null): string {
  if (!total || total <= 0) return "Parameter count not published";
  if (total >= 1_000_000_000) return (total / 1_000_000_000).toFixed(1) + " billion parameters";
  if (total >= 1_000_000) return (total / 1_000_000).toFixed(1) + " million parameters";
  return formatCount(total) + " parameters";
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatDhakaTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Time unavailable";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value || "";
  const day = get("day");
  const month = get("month").replace(".", "");
  const year = get("year");
  const hour = get("hour");
  const minute = get("minute");
  const dayPeriod = get("dayPeriod").toUpperCase();
  return day + " " + month + " " + year + ", " + hour + ":" + minute + " " + dayPeriod + " Dhaka";
}

function pipelineLabel(tag: string | null | undefined): string {
  if (!tag) return "Task not declared";
  return titleCaseWords(tag);
}

function libraryLabel(name: string | null | undefined): string {
  if (!name) return "Library not declared";
  return titleCaseWords(name);
}

async function fetchJson(url: string): Promise<{ status: number; text: string; json: unknown }> {
  const res = await fetch(url, {
    method: "GET",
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
  return { status: res.status, text, json };
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function buildSnapshot(modelId: string, compact: Record<string, unknown>, detail: Record<string, unknown> | null): ModelSnapshot {
  const tags = Array.isArray(compact.tags) ? compact.tags.map((tag) => String(tag)) : Array.isArray(detail?.tags) ? (detail!.tags as unknown[]).map((tag) => String(tag)) : [];
  const card = asRecord(detail?.cardData);
  const cardLicense = typeof card.license === "string" ? card.license : null;
  const cardLicenseName = typeof card.license_name === "string" ? card.license_name : null;
  const license = licenseFrom(tags, cardLicense, cardLicenseName);
  const siblings = Array.isArray(detail?.siblings) ? (detail!.siblings as unknown[]) : [];
  const siblingSafe = siblings.some((item) => {
    const name = String(asRecord(item).rfilename || "");
    return name.endsWith(".safetensors");
  });
  const safetensors = tags.includes("safetensors") || siblingSafe || Boolean(detail?.safetensors);
  const safetensorsInfo = asRecord(detail?.safetensors);
  const parameterCount = typeof safetensorsInfo.total === "number" ? safetensorsInfo.total : null;
  const names = displayNameFor(String(compact.id || modelId));
  const gatedRaw = compact.gated ?? detail?.gated ?? false;
  const gated: boolean | string = typeof gatedRaw === "boolean" || typeof gatedRaw === "string" ? gatedRaw : Boolean(gatedRaw);
  const isPrivate = Boolean(compact.private ?? detail?.private);
  const lastModified = String(compact.lastModified || detail?.lastModified || "");
  const library = String(compact.library_name || detail?.library_name || "");
  const pipeline = String(compact.pipeline_tag || detail?.pipeline_tag || "");
  const sha = String(compact.sha || detail?.sha || "");

  return {
    modelId: String(compact.id || modelId),
    displayName: names.displayName,
    organization: names.organization,
    organizationLabel: names.organizationLabel,
    commitSha: sha,
    downloads: Number(compact.downloads ?? detail?.downloads ?? 0),
    likes: Number(compact.likes ?? detail?.likes ?? 0),
    gated,
    gatedLabel: gatedLabel(gated),
    visibility: isPrivate ? "Private" : "Public",
    licenseId: license.licenseId,
    licenseLabel: license.licenseLabel,
    licenseKind: license.licenseKind,
    library,
    libraryLabel: libraryLabel(library),
    pipeline,
    pipelineLabel: pipelineLabel(pipeline),
    safetensors,
    parameterCount,
    parameterLabel: formatParameters(parameterCount),
    lastModified,
    lastModifiedLabel: lastModified ? formatDhakaTime(lastModified) : "Update time unavailable",
    sourceUrl: compactModelUrl(modelId),
    fetchedAt: new Date().toISOString(),
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function scoreModel(model: ModelSnapshot): ProvenanceScore {
  const shaOk = /^[0-9a-f]{7,64}$/i.test(model.commitSha);
  const integrity = (shaOk ? 15 : 0) + (model.safetensors ? 10 : 3);
  const integrityNote = shaOk && model.safetensors
    ? "The repository is pinned to a commit and publishes safetensors weights."
    : shaOk
      ? "A commit pin is present, but safetensors weights were not confirmed."
      : "The commit pin could not be confirmed from the hub record.";

  let licenseScore = 8;
  let licenseNote = "The license needs a manual reading before commercial use.";
  if (model.licenseKind === "permissive") {
    licenseScore = 25;
    licenseNote = model.licenseLabel + " is a permissive license with clear commercial terms.";
  } else if (model.licenseKind === "community") {
    licenseScore = 16;
    licenseNote = model.licenseLabel + " allows use under community terms that should be reviewed.";
  } else if (model.licenseKind === "restricted") {
    licenseScore = 6;
    licenseNote = model.licenseLabel + " restricts commercial deployment.";
  } else {
    licenseScore = 5;
    licenseNote = "No license was declared on the model card or tags.";
  }

  let accessScore = 12;
  let accessNote = "Access status could not be classified cleanly.";
  if (model.visibility === "Private") {
    accessScore = 0;
    accessNote = "The repository is private, so independent reproduction is blocked.";
  } else if (model.gated === false || model.gated === "false") {
    accessScore = 25;
    accessNote = "Weights are public and ungated, so another party can reproduce the download.";
  } else if (model.gated === "auto") {
    accessScore = 15;
    accessNote = "Access is public but gated automatically behind an acceptance step.";
  } else {
    accessScore = 10;
    accessNote = "Access requires manual approval, which limits independent reproduction.";
  }

  const downloadScore = clamp(Math.log10(model.downloads + 1) / 6.5, 0, 1) * 12;
  const likeScore = clamp(Math.log10(model.likes + 1) / 4.2, 0, 1) * 7;
  let recencyScore = 2;
  if (model.lastModified) {
    const ageDays = (Date.now() - new Date(model.lastModified).getTime()) / 86_400_000;
    if (ageDays <= 120) recencyScore = 6;
    else if (ageDays <= 365) recencyScore = 4.5;
    else if (ageDays <= 730) recencyScore = 3;
    else recencyScore = 1.5;
  }
  const adoption = Math.round(downloadScore + likeScore + recencyScore);
  const adoptionNote =
    formatCount(model.downloads) +
    " downloads in the last 30 days and " +
    formatCount(model.likes) +
    " community likes. Last hub update: " +
    model.lastModifiedLabel +
    ".";

  const pillars = [
    { id: "integrity" as const, label: "Weight and Commit Integrity", score: integrity, max: 25, note: integrityNote },
    { id: "license" as const, label: "Commercial License Clarity", score: licenseScore, max: 25, note: licenseNote },
    { id: "access" as const, label: "Open Access and Reproducibility", score: accessScore, max: 25, note: accessNote },
    { id: "adoption" as const, label: "Ecosystem Adoption and Maintenance", score: clamp(adoption, 0, 25), max: 25, note: adoptionNote },
  ];
  const total = pillars.reduce((sum, pillar) => sum + pillar.score, 0);
  const grade =
    total >= 85 ? "Enterprise Ready" :
    total >= 70 ? "Strong Provenance" :
    total >= 55 ? "Conditional Review" :
    "Limited Provenance";
  return { total, grade, pillars };
}

export function evaluateCompliance(
  model: ModelSnapshot,
  score: ProvenanceScore,
  context: DeploymentContext,
  minDownloads: number
): ComplianceResult {
  const contextLabel = CONTEXT_LABELS[context];
  const belowAdoption = model.downloads < minDownloads;
  const gated = !(model.gated === false || model.gated === "false");
  const privateRepo = model.visibility === "Private";
  let clearance: Clearance = "PASS";
  let rationale = "";

  if (privateRepo) {
    clearance = "RESTRICTED";
    rationale = "The repository is private, so " + contextLabel + " cannot rely on a public provenance record.";
  } else if (context === "commercial") {
    if (model.licenseKind === "restricted" || model.licenseKind === "unknown") {
      clearance = "RESTRICTED";
      rationale = model.licenseLabel + " does not give Commercial SaaS a clear right to ship the model.";
    } else if (model.licenseKind === "community" || gated || belowAdoption || score.total < 70) {
      clearance = "REVIEW";
      rationale = "Commercial SaaS can proceed only after review. " +
        (model.licenseKind === "community" ? model.licenseLabel + " carries community conditions. " : "") +
        (gated ? "The weights sit behind an access gate. " : "") +
        (belowAdoption ? "Downloads are below the adoption threshold you set. " : "") +
        (score.total < 70 ? "The readiness score is below 70. " : "");
    } else {
      rationale = model.licenseLabel + " is permissive, the weights are openly reachable, and adoption clears the threshold for Commercial SaaS.";
    }
  } else if (context === "agent") {
    if (!model.commitSha || model.licenseKind === "restricted") {
      clearance = "RESTRICTED";
      rationale = "An autonomous agent needs a pinned commit and a usable license before it can bind this model.";
    } else if (gated || !model.safetensors || belowAdoption || score.total < 65) {
      clearance = "REVIEW";
      rationale = "The agent can reference this model, but reproducibility needs review. " +
        (gated ? "An access gate stands between the agent and the weights. " : "") +
        (!model.safetensors ? "Safetensors weights were not confirmed. " : "") +
        (belowAdoption ? "Adoption is below the threshold you set. " : "");
    } else {
      rationale = "The commit is pinned, safetensors weights are present, and access is open enough for an autonomous agent to reproduce the model.";
    }
  } else if (context === "finance") {
    if (model.licenseKind === "restricted" || model.licenseKind === "unknown" || score.total < 55) {
      clearance = "RESTRICTED";
      rationale = "Regulated Finance needs a declared license and a stronger provenance score than this record currently shows.";
    } else if (model.licenseKind !== "permissive" || gated || belowAdoption || score.total < 78) {
      clearance = "REVIEW";
      rationale = "Regulated Finance should hold this model for review. " +
        (model.licenseKind !== "permissive" ? model.licenseLabel + " is not a plain permissive license. " : "") +
        (gated ? "Manual or automatic gating weakens audit reproducibility. " : "") +
        (belowAdoption ? "Downloads are below the adoption threshold you set. " : "") +
        (score.total < 78 ? "The readiness score is below the finance bar of 78. " : "");
    } else {
      rationale = "Permissive licensing, open access, pinned weights, and adoption support a Regulated Finance clearance.";
    }
  } else {
    if (model.licenseKind === "restricted") {
      clearance = "REVIEW";
      rationale = "Open Academic Research can study the record, but the license restricts redistribution and should be reviewed.";
    } else if (gated || belowAdoption) {
      clearance = "REVIEW";
      rationale = "Academic use is plausible, yet " +
        (gated ? "the access gate " : "") +
        (gated && belowAdoption ? "and " : "") +
        (belowAdoption ? "adoption below your threshold " : "") +
        "should be noted in the research record.";
    } else {
      rationale = "The public record, license statement, and adoption level are sufficient for Open Academic Research.";
    }
  }

  return {
    context,
    contextLabel,
    minDownloads,
    clearance,
    rationale: rationale.replace(/\s+/g, " ").trim(),
  };
}

export async function inspectModel(modelIdInput: string): Promise<{ model: ModelSnapshot; score: ProvenanceScore; compactText: string; compactStatus: number }> {
  const modelId = normalizeModelId(modelIdInput);
  const compactUrl = compactModelUrl(modelId);
  const compact = await fetchJson(compactUrl);
  if (compact.status === 401 || compact.status === 403) {
    throw new Error("This model is gated or private, and the public hub record could not be read.");
  }
  if (compact.status === 404 || !compact.json || typeof compact.json !== "object") {
    throw new Error("Hugging Face did not return a public model for that ID.");
  }
  if (compact.status >= 400) {
    throw new Error("Hugging Face returned an error while reading this model.");
  }
  let detail: Record<string, unknown> | null = null;
  try {
    const rich = await fetchJson(detailModelUrl(modelId));
    if (rich.status === 200 && rich.json && typeof rich.json === "object") {
      detail = rich.json as Record<string, unknown>;
    }
  } catch {
    detail = null;
  }
  const model = buildSnapshot(modelId, compact.json as Record<string, unknown>, detail);
  return { model, score: scoreModel(model), compactText: compact.text, compactStatus: compact.status };
}

function generateReceiptId(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return "MC" + y + m + d + rand;
}

export async function attestModel(input: {
  modelId: string;
  context?: string;
  minDownloads?: number;
}): Promise<SignedModelclaspReceipt> {
  const context = (["commercial", "agent", "finance", "research"].includes(String(input.context))
    ? input.context
    : "commercial") as DeploymentContext;
  const minDownloads = Math.max(0, Math.floor(Number(input.minDownloads ?? 10000)));
  const inspected = await inspectModel(input.modelId);
  const creds = primusCredentials();
  let model = inspected.model;
  let source: SourceProofRecord;

  if (creds.live) {
    const attested = await attestHuggingFaceUrl(compactModelUrl(normalizeModelId(input.modelId)));
    const revealed = asRecord(attested.revealedJson);
    if (revealed.sha || revealed.id) {
      model = buildSnapshot(normalizeModelId(input.modelId), revealed, null);
      model = {
        ...inspected.model,
        commitSha: String(revealed.sha || inspected.model.commitSha),
        downloads: Number(revealed.downloads ?? inspected.model.downloads),
        likes: Number(revealed.likes ?? inspected.model.likes),
        gated: (revealed.gated as boolean | string) ?? inspected.model.gated,
        gatedLabel: gatedLabel((revealed.gated as boolean | string) ?? inspected.model.gated),
      };
    }
    source = attested.proof;
  } else {
    source = {
      sourceLabel: "Hugging Face Hub",
      url: compactModelUrl(normalizeModelId(input.modelId)),
      fetchedAt: new Date().toISOString(),
      httpStatus: inspected.compactStatus,
      responseSha256: sha256Hex(inspected.compactText),
      mode: "preview",
      primusVerified: false,
    };
  }

  const score = scoreModel(model);
  const compliance = evaluateCompliance(model, score, context, minDownloads);
  const issuedAt = new Date().toISOString();
  const mode: "live" | "preview" = creds.live ? "live" : "preview";
  const payload: ModelclaspReceiptPayload = {
    id: generateReceiptId(),
    version: "1.0",
    mode,
    attestationModeLabel: mode === "live" ? "Primus zkTLS Attestation" : "Preview Mode Receipt",
    issuedAt,
    issuedAtLabel: formatDhakaTime(issuedAt),
    model,
    score,
    compliance,
    source,
  };
  const payloadSha256 = sha256Hex(canonicalJson(payload));
  const hmacSignature = signHmacHex(payloadSha256);
  const receipt = { payload, payloadSha256, hmacSignature };
  await saveReceipt(receipt);
  return receipt;
}

export async function comparePresets(): Promise<Array<{ model: ModelSnapshot; score: ProvenanceScore }>> {
  const results = await Promise.all(
    PRESETS.map(async (preset) => {
      try {
        const inspected = await inspectModel(preset.modelId);
        return { model: inspected.model, score: inspected.score };
      } catch {
        return null;
      }
    })
  );
  return results.filter((item): item is { model: ModelSnapshot; score: ProvenanceScore } => Boolean(item));
}

export async function verifyReceiptBundle(input: {
  payload?: ModelclaspReceiptPayload;
  payloadSha256?: string;
  hmacSignature?: string;
  receiptId?: string;
  id?: string;
}): Promise<{
  valid: boolean;
  reason: string;
  receipt: SignedModelclaspReceipt | null;
  checks: {
    structureValid: boolean;
    digestMatch: boolean;
    hmacValid: boolean;
    primusChecked: boolean;
    primusVerified: boolean;
  };
}> {
  let payload = input.payload;
  let payloadSha256 = input.payloadSha256;
  let hmacSignature = input.hmacSignature;
  const lookupId = (input.receiptId || input.id || "").trim();

  if (!payload && lookupId) {
    const stored = await getReceipt(lookupId);
    if (!stored) {
      return {
        valid: false,
        reason: "No stored receipt matches that ID.",
        receipt: null,
        checks: { structureValid: false, digestMatch: false, hmacValid: false, primusChecked: false, primusVerified: false },
      };
    }
    payload = stored.payload;
    payloadSha256 = stored.payloadSha256;
    hmacSignature = stored.hmacSignature;
  }

  const structureValid = Boolean(
    payload &&
    typeof payload.id === "string" &&
    payload.model &&
    typeof payload.model.commitSha === "string" &&
    typeof payloadSha256 === "string" &&
    typeof hmacSignature === "string"
  );

  if (!structureValid || !payload || !payloadSha256 || !hmacSignature) {
    return {
      valid: false,
      reason: "The proof is missing a signed Modelclasp payload.",
      receipt: null,
      checks: { structureValid: false, digestMatch: false, hmacValid: false, primusChecked: false, primusVerified: false },
    };
  }

  const digestMatch = sha256Hex(canonicalJson(payload)) === payloadSha256;
  const hmacValid = verifyHmacHex(payloadSha256, hmacSignature);
  let primusChecked = false;
  let primusVerified = false;
  if (payload.mode === "live" && payload.source?.attestation) {
    primusChecked = true;
    primusVerified = await verifyPrimusRecord(payload.source.attestation);
  }

  const valid = digestMatch && hmacValid && (!primusChecked || primusVerified);
  const receipt = { payload, payloadSha256, hmacSignature };
  let reason = "Authentic Proof. The payload digest and signature match the sealed record.";
  if (!digestMatch || !hmacValid) {
    reason = "Tampered Payload Detected. The digest or signature no longer matches the sealed record.";
  } else if (primusChecked && !primusVerified) {
    reason = "The local signature matches, but the Primus attestation could not be verified.";
  } else if (payload.mode === "preview") {
    reason = "Authentic Proof. This Preview Mode Receipt matches its signature and has not been altered.";
  }

  return {
    valid,
    reason,
    receipt,
    checks: { structureValid, digestMatch, hmacValid, primusChecked, primusVerified },
  };
}
