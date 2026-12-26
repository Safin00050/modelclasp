"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Download, FileCode2, FileText, Loader2, Search, Stamp, Weight } from "lucide-react";
import type { ManifestCategory, ModelManifest, ModelSnapshot, SignedModelclaspReceipt } from "@/lib/types";
import { formatBytes, formatCount } from "./Hero";
import { ProviderIcon } from "./ProviderIcon";

type Filter = "all" | ManifestCategory;

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: "all", label: "All Files" },
  { id: "weights", label: "Weights" },
  { id: "configs", label: "Configs" },
  { id: "docs", label: "Docs" },
];

const CATEGORY_LABEL: Record<ManifestCategory, string> = {
  weights: "Weights",
  configs: "Config",
  docs: "Docs",
  other: "Other",
};

function categoryIcon(category: ManifestCategory) {
  if (category === "weights") return <Weight className="w-3.5 h-3.5 text-[#93C5FD]" />;
  if (category === "docs") return <FileText className="w-3.5 h-3.5 text-[#9DB4F5]" />;
  return <FileCode2 className="w-3.5 h-3.5 text-[#B8BCC6]" />;
}

export function buildBomDocument(model: ModelSnapshot, manifest: ModelManifest) {
  return {
    bomFormat: "Modelclasp AI Bill of Materials",
    specVersion: "1.0",
    generatedAt: new Date().toISOString(),
    component: {
      type: "machine learning model",
      name: model.displayName,
      publisher: model.organizationLabel,
      repository: model.modelId,
      source: "Hugging Face Hub",
      commitSha: model.commitSha,
      license: model.licenseLabel,
      access: model.gatedLabel,
      library: model.libraryLabel,
      task: model.pipelineLabel,
      parameters: model.parameterLabel,
      downloadsLast30Days: model.downloads,
      likes: model.likes,
    },
    composition: {
      fileCount: manifest.fileCount,
      totalBytes: manifest.totalBytes,
      safetensorsShardCount: manifest.safetensorsShardCount,
      weights: manifest.categories.weights,
      configs: manifest.categories.configs,
      docs: manifest.categories.docs,
      other: manifest.categories.other,
      manifestSha256: manifest.manifestSha256,
    },
    files: manifest.files.map((file) => ({ path: file.path, sizeBytes: file.size, category: file.category, oid: file.oid })),
  };
}

export function MbomTab({ model, manifest }: { model: ModelSnapshot; manifest: ModelManifest }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [sealing, setSealing] = useState(false);
  const [sealed, setSealed] = useState<SignedModelclaspReceipt | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [grown, setGrown] = useState(false);
  useEffect(() => {
    setGrown(false);
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => setGrown(true)));
    return () => cancelAnimationFrame(frame);
  }, [manifest.manifestSha256]);

  const files = useMemo(() => {
    const q = search.trim().toLowerCase();
    return manifest.files.filter((file) => (filter === "all" || file.category === filter) && (!q || file.path.toLowerCase().includes(q)));
  }, [manifest, filter, search]);

  const basis = manifest.totalBytes > 0;
  const share = (category: ManifestCategory) => {
    if (basis) return (manifest.categories[category].bytes / manifest.totalBytes) * 100;
    return manifest.fileCount ? (manifest.categories[category].count / manifest.fileCount) * 100 : 0;
  };
  const visualShare = (category: ManifestCategory) => {
    const present = (["weights", "configs", "docs", "other"] as ManifestCategory[]).filter((c) => manifest.categories[c].count > 0);
    if (!present.includes(category)) return 0;
    const floor = 5;
    const raw = present.map((c) => Math.sqrt(Math.max(share(c), 0.01)));
    const sum = raw.reduce((a, b) => a + b, 0) || 1;
    const scaled = present.map((c, i) => floor + (raw[i] / sum) * (100 - floor * present.length));
    return scaled[present.indexOf(category)];
  };
  const pctLabel = (category: ManifestCategory) => {
    const pct = share(category);
    if (pct > 0 && pct < 0.1) return "under 0.1%";
    return pct.toFixed(1) + "%";
  };

  const segments: Array<{ id: ManifestCategory; label: string; color: string }> = [
    { id: "weights", label: "Safetensors and weight files", color: "#1D4ED8" },
    { id: "configs", label: "Config and tokenizer files", color: "#64748B" },
    { id: "docs", label: "Docs and license", color: "#78716C" },
    { id: "other", label: "Other files", color: "#8A8A85" },
  ];

  const downloadBom = () => {
    const blob = new Blob([JSON.stringify(buildBomDocument(model, manifest), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "modelclasp-mbom-" + model.displayName.replace(/[^A-Za-z0-9]+/g, "") + ".json";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const seal = async () => {
    setSealing(true);
    setError(null);
    try {
      const res = await fetch("/api/attest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ modelId: model.modelId, kind: "mbom" }),
      });
      const data = (await res.json()) as { ok: boolean; receipt?: SignedModelclaspReceipt; error?: string };
      if (!res.ok || !data.ok || !data.receipt) throw new Error(data.error || "Could not seal the dossier.");
      setSealed(data.receipt);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not seal the dossier.");
    } finally {
      setSealing(false);
    }
  };

  return (
    <div className="animate-tab-in grid lg:grid-cols-[1.45fr_0.85fr] gap-6">
      <div className="space-y-6 min-w-0">
        <section className="paper-card rounded-2xl p-5 sm:p-7">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
            <div>
              <div className="rule-label text-[#1D4ED8]">Repository Composition</div>
              <div className="mt-1 flex items-center gap-3"><span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E4E4E0] bg-[#F7F6F3]"><ProviderIcon modelId={model.modelId} size={24} /></span><h3 className="font-display text-[26px] sm:text-[30px] font-medium text-[#181A20]">{model.displayName}</h3></div>
            </div>
            <div className="text-sm text-[#52525B]">
              {manifest.fileCount} files, {formatBytes(manifest.totalBytes)} in total
            </div>
          </div>

          <div className="mt-5 flex h-5 w-full overflow-hidden rounded-md border border-[#E4E4E0] bg-[#F1F0EC]" role="img" aria-label="Repository composition strip">
            {segments.map((segment) => {
              const pct = share(segment.id);
              if (pct <= 0) return null;
              return <div key={segment.id} className="bar-grow h-full" style={{ width: (grown ? visualShare(segment.id) : 0) + "%", background: segment.color }} title={segment.label} />;
            })}
          </div>
          <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
            {segments.map((segment) => (
              <div key={segment.id} className="flex items-start gap-2.5">
                <span className="mt-1.5 h-3 w-3 rounded-sm shrink-0" style={{ background: segment.color }} />
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold text-[#181A20]">{segment.label}</div>
                  <div className="text-[12.5px] text-[#52525B]">
                    {manifest.categories[segment.id].count} files, {formatBytes(manifest.categories[segment.id].bytes)} ({pctLabel(segment.id)})
                  </div>
                </div>
              </div>
            ))}
          </div>

          <dl className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-px bg-[#E4E4E0] border border-[#E4E4E0] rounded-xl overflow-hidden">
            {[
              { label: "Safetensors Shards", value: String(manifest.safetensorsShardCount) },
              { label: "Parameters", value: model.parameterLabel },
              { label: "Library", value: model.libraryLabel },
              { label: "Task", value: model.pipelineLabel },
            ].map((item) => (
              <div key={item.label} className="bg-[#FCFCFB] px-4 py-3">
                <dt className="rule-label text-[#78716C]">{item.label}</dt>
                <dd className="mt-1 text-[15px] font-semibold text-[#181A20]">{item.value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="plum-panel rounded-2xl overflow-hidden">
          <div className="px-5 sm:px-7 pt-6 pb-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-[#FCFCFB]/10">
            <div>
              <div className="rule-label text-[#93C5FD]">File and Weight Tree</div>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-[#B8BCC6]">
                <span>Pinned to commit</span>
                <code className="font-mono text-[12.5px] text-[#FCFCFB] bg-[#FCFCFB]/8 border border-[#FCFCFB]/10 rounded px-2 py-0.5 break-all">{model.commitSha}</code>
              </div>
            </div>
            <label className="flex items-center gap-2 rounded-lg border border-[#FCFCFB]/15 bg-[#FCFCFB]/5 px-3 py-2 md:w-64">
              <Search className="w-4 h-4 text-[#B8BCC6]" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Find a file"
                aria-label="Find a file"
                className="w-full bg-transparent text-sm text-[#FCFCFB] placeholder:text-[#A1A1AA] focus:outline-none"
              />
            </label>
          </div>

          <div className="px-5 sm:px-7 py-3 flex flex-wrap gap-2 border-b border-[#FCFCFB]/10">
            {FILTERS.map((item) => {
              const count = item.id === "all" ? manifest.fileCount : manifest.categories[item.id].count;
              const active = filter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  className={"cursor-pointer rounded-md px-3 py-1.5 text-[13px] font-semibold border transition-colors " + (active ? "bg-[#1D4ED8] border-[#1D4ED8] text-[#FCFCFB]" : "border-[#FCFCFB]/15 text-[#B8BCC6] hover:text-[#FCFCFB] hover:border-[#FCFCFB]/40")}
                >
                  {item.label} <span className="font-mono opacity-80">{count}</span>
                </button>
              );
            })}
          </div>

          <div className="hidden sm:grid grid-cols-[1fr_110px_90px] gap-3 px-7 py-2 text-[11px] uppercase tracking-[0.14em] text-[#A1A1AA] border-b border-[#FCFCFB]/10">
            <span>File path</span>
            <span className="text-right">Size</span>
            <span className="text-right">Group</span>
          </div>
          <ul className="file-scroll max-h-[420px] overflow-y-auto divide-y divide-[#FCFCFB]/6">
            {files.map((file) => (
              <li key={file.path} className="grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_110px_90px] gap-3 px-5 sm:px-7 py-2.5 items-center hover:bg-[#FCFCFB]/4">
                <span className="flex items-center gap-2.5 min-w-0">
                  {categoryIcon(file.category)}
                  <code className="font-mono text-[13px] text-[#FCFCFB] truncate">{file.path}</code>
                </span>
                <span className="font-mono text-[12.5px] text-[#B8BCC6] text-right">{formatBytes(file.size)}</span>
                <span className="hidden sm:block text-[12.5px] text-[#B8BCC6] text-right">{CATEGORY_LABEL[file.category]}</span>
              </li>
            ))}
            {files.length === 0 && <li className="px-7 py-8 text-center text-sm text-[#B8BCC6]">No files match this filter.</li>}
          </ul>
        </section>
      </div>

      <aside className="space-y-6 min-w-0">
        <section className="paper-card rounded-2xl overflow-hidden">
          <div className="bg-[#181A20] px-6 py-5 text-[#FCFCFB]">
            <div className="rule-label text-[#93C5FD]">Cryptographic MBOM</div>
            <h3 className="font-display text-[26px] font-medium mt-1">Export and Seal</h3>
          </div>
          <div className="p-6 space-y-4">
            <p className="text-[14.5px] leading-6 text-[#3F3F46]">
              Download the bill of materials as a JSON document, or seal it into a signed dossier that records the commit, the manifest digest, and the Hugging Face response digest.
            </p>
            <dl className="text-sm divide-y divide-[#E4E4E0] border-y border-[#E4E4E0]">
              <div className="py-2.5 flex justify-between gap-3"><dt className="text-[#52525B]">License</dt><dd className="font-semibold text-right">{model.licenseLabel}</dd></div>
              <div className="py-2.5 flex justify-between gap-3"><dt className="text-[#52525B]">Access</dt><dd className="font-semibold text-right">{model.gatedLabel}</dd></div>
              <div className="py-2.5 flex justify-between gap-3"><dt className="text-[#52525B]">30 Day Downloads</dt><dd className="font-mono text-right">{formatCount(model.downloads)}</dd></div>
              <div className="py-2.5 flex justify-between gap-3"><dt className="text-[#52525B]">Community Likes</dt><dd className="font-mono text-right">{formatCount(model.likes)}</dd></div>
              <div className="py-2.5 flex flex-col gap-1">
                <dt className="text-[#52525B]">Manifest Digest</dt>
                <dd><code className="font-mono text-[12px] break-all text-[#1D4ED8]">{manifest.manifestSha256}</code></dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={downloadBom}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#181A20] text-[#181A20] hover:bg-[#181A20] hover:text-[#FCFCFB] px-4 py-3 text-[15px] font-semibold transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download AI Bill of Materials</span>
            </button>
            <button
              type="button"
              onClick={seal}
              disabled={sealing}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-[#FCFCFB] px-4 py-3 text-[15px] font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              {sealing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Stamp className="w-4 h-4" />}
              <span>Seal MBOM Proof Dossier</span>
            </button>

            {error && <p className="text-sm text-[#1E40AF]">{error}</p>}

            {sealed && (
              <div className="rounded-xl border border-[#15803D]/40 bg-[#15803D]/8 p-4">
                <div className="text-sm font-semibold text-[#15803D]">{sealed.payload.mode === "live" ? "Dossier sealed with Primus zkTLS" : "Dossier sealed in Preview Mode"}</div>
                <div className="mt-1 text-sm text-[#3F3F46]">
                  Dossier ID <code className="font-mono">{sealed.payload.id}</code>
                </div>
                <Link href={"/r/" + sealed.payload.id} className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D4ED8] hover:text-[#1D4ED8]">
                  Open the sealed dossier
                </Link>
              </div>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-[#E4E4E0] bg-[#F1F0EC] p-6">
          <div className="rule-label text-[#78716C]">How the manifest is pinned</div>
          <ol className="mt-3 space-y-3 text-[14px] leading-6 text-[#3F3F46]">
            <li><span className="font-semibold text-[#181A20]">1.</span> The compact Hugging Face model record supplies the current commit SHA.</li>
            <li><span className="font-semibold text-[#181A20]">2.</span> The repository tree is read at that exact revision, so every file belongs to the pinned commit.</li>
            <li><span className="font-semibold text-[#181A20]">3.</span> Each path, size, and object ID is hashed into the manifest digest shown above.</li>
          </ol>
        </section>
      </aside>
    </div>
  );
}
