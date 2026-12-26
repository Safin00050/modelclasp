"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Copy, Download, Loader2, ShieldCheck } from "lucide-react";
import { ModelclaspLogo } from "@/components/ModelclaspLogo";
import { StudioBackdrop } from "@/components/StudioBackdrop";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import type { ModelManifest, ModelSnapshot, SignedModelclaspReceipt } from "@/lib/types";

function formatCount(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}

function formatBytes(bytes: number): string {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = bytes;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i += 1;
  }
  return (value >= 100 || i === 0 ? Math.round(value).toString() : value.toFixed(1)) + " " + units[i];
}

function ModelBlock({ title, model, manifest, tone }: { title: string; model: ModelSnapshot; manifest?: ModelManifest; tone: "coral" | "cobalt" }) {
  const rows: Array<[string, React.ReactNode]> = [
    ["Repository", <code key="r" className="font-mono text-[12.5px] break-all">{model.modelId}</code>],
    ["Publisher", model.organizationLabel],
    ["Pinned Commit SHA", <code key="s" className="font-mono text-[12.5px] break-all text-[#1D4ED8]">{model.commitSha}</code>],
    ["License", model.licenseLabel],
    ["Access", model.gatedLabel],
    ["Parameters", model.parameterLabel],
    ["30 Day Downloads", formatCount(model.downloads)],
    ["Community Likes", formatCount(model.likes)],
  ];
  if (manifest) {
    rows.push(["Safetensors Shards", String(manifest.safetensorsShardCount)]);
    rows.push(["Repository Files", manifest.fileCount + " files, " + formatBytes(manifest.totalBytes)]);
  }
  return (
    <div className="border border-[#E4E4E0] rounded-xl overflow-hidden">
      <div className={"px-5 py-3 flex items-center justify-between " + (tone === "coral" ? "bg-[#1D4ED8] text-[#FCFCFB]" : "bg-[#15803D] text-[#FCFCFB]")}>
        <span className="rule-label">{title}</span>
        <span className="font-display text-lg font-medium">{model.displayName}</span>
      </div>
      <dl className="divide-y divide-[#E4E4E0]">
        {rows.map(([label, value]) => (
          <div key={label} className="grid grid-cols-[140px_1fr] sm:grid-cols-[190px_1fr] gap-3 px-5 py-2.5 text-[14px]">
            <dt className="text-[#52525B]">{label}</dt>
            <dd className="font-semibold text-[#181A20] min-w-0">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export default function ReceiptPage() {
  const params = useParams<{ id: string }>();
  const id = String(params?.id || "");
  const [receipt, setReceipt] = useState<SignedModelclaspReceipt | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [valid, setValid] = useState<boolean | null>(null);

  useEffect(() => {
    if (!id) return;
    fetch("/api/receipt?id=" + encodeURIComponent(id))
      .then(async (res) => {
        const data = (await res.json()) as { ok: boolean; receipt?: SignedModelclaspReceipt; error?: string };
        if (!res.ok || !data.ok || !data.receipt) throw new Error(data.error || "This dossier could not be found.");
        setReceipt(data.receipt);
        const verifyRes = await fetch("/api/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            payload: data.receipt.payload,
            payloadSha256: data.receipt.payloadSha256,
            hmacSignature: data.receipt.hmacSignature,
          }),
        });
        const verifyData = (await verifyRes.json()) as { valid?: boolean };
        setValid(Boolean(verifyData.valid));
      })
      .catch((err) => setError(err instanceof Error ? err.message : "This dossier could not be found."))
      .finally(() => setLoading(false));
  }, [id]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleDownload = () => {
    if (!receipt) return;
    const blob = new Blob([JSON.stringify(receipt, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "modelclasp-dossier-" + receipt.payload.id + ".json";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const payload = receipt?.payload;
  const manifest = payload?.manifest;
  const isComparison = payload?.dossierKind === "comparison" && payload.counterpart;

  return (
    <div className="relative min-h-screen flex flex-col">
      <StudioBackdrop />
      <Navbar mode="preview" />
      <main className="relative z-10 flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-8 pb-8">
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-medium text-[#3F3F46] hover:text-[#1D4ED8]">
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Workbench</span>
        </Link>

        {loading && (
          <div className="mt-10 flex items-center gap-2 text-[#52525B]">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading dossier</span>
          </div>
        )}

        {error && <div className="mt-8 paper-card rounded-2xl p-6 text-[#1E3A8A]">{error}</div>}

        {receipt && payload && (
          <article className="mt-6 bg-[#FCFCFB] border border-[#E4E4E0] shadow-[0_30px_60px_-40px_rgba(28,21,36,0.5)] rounded-sm overflow-hidden">
            <header className="bg-[#181A20] text-[#FCFCFB] px-6 sm:px-10 py-7 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
              <div className="flex items-center gap-4">
                <ModelclaspLogo size={52} />
                <div>
                  <div className="rule-label text-[#93C5FD]">Cryptographic AI MBOM Dossier</div>
                  <h1 className="font-display text-[28px] sm:text-[34px] leading-tight font-medium mt-1">
                    {payload.dossierKindLabel || "AI Model Provenance Dossier"}
                  </h1>
                </div>
              </div>
              <div className="sm:text-right">
                <div className="rule-label text-[#B8BCC6]">Dossier ID</div>
                <code className="font-mono text-[15px]">{payload.id}</code>
                <div className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-[#FCFCFB]/10 px-2.5 py-1 text-xs font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#86EFAC]" />
                  {payload.attestationModeLabel}
                </div>
              </div>
            </header>

            <div className="px-6 sm:px-10 py-8 space-y-7">
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <span className={"inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-semibold " + (valid ? "bg-[#15803D] text-[#FCFCFB]" : "bg-[#1D4ED8] text-[#FCFCFB]")}>
                  <ShieldCheck className="w-4 h-4" />
                  {valid === null ? "Checking signature" : valid ? "Signature verified" : "Signature mismatch"}
                </span>
                <span className="text-[#52525B]">Issued {payload.issuedAtLabel}</span>
              </div>

              <div className={isComparison ? "grid md:grid-cols-2 gap-5" : ""}>
                <ModelBlock title={isComparison ? "Model A" : "Model Record"} model={payload.model} manifest={manifest} tone="coral" />
                {isComparison && payload.counterpart && (
                  <ModelBlock title="Model B" model={payload.counterpart} manifest={payload.counterpartManifest} tone="cobalt" />
                )}
              </div>

              {payload.verdict && (
                <section className="border-l-4 border-[#1D4ED8] bg-[#F7F6F3] px-5 py-4">
                  <div className="rule-label text-[#1D4ED8]">Comparison Verdict</div>
                  <ul className="mt-2 space-y-1.5 text-[14.5px] leading-6 text-[#181A20]">
                    <li>{payload.verdict.licenseVerdict}</li>
                    <li>{payload.verdict.accessVerdict}</li>
                    <li>{payload.verdict.adoptionLeader}</li>
                    <li>{payload.verdict.weightFormatVerdict}</li>
                  </ul>
                </section>
              )}

              {manifest && (
                <section>
                  <div className="flex items-end justify-between gap-3 border-b border-[#181A20]/15 pb-2">
                    <h2 className="font-display text-[24px] font-medium">File Manifest Summary</h2>
                    <span className="text-sm text-[#52525B]">{manifest.fileCount} files</span>
                  </div>
                  <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
                    {[
                      { label: "Weight files", stat: manifest.categories.weights },
                      { label: "Config and tokenizer", stat: manifest.categories.configs },
                      { label: "Docs and license", stat: manifest.categories.docs },
                      { label: "Other files", stat: manifest.categories.other },
                    ].map((item) => (
                      <div key={item.label} className="border border-[#E4E4E0] rounded-lg px-4 py-3">
                        <div className="rule-label text-[#78716C]">{item.label}</div>
                        <div className="mt-1 font-display text-[24px] font-medium">{item.stat.count}</div>
                        <div className="text-xs text-[#52525B]">{formatBytes(item.stat.bytes)}</div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 overflow-hidden border border-[#E4E4E0] rounded-lg">
                    <table className="w-full text-[13px]">
                      <thead className="bg-[#F1F0EC] text-left text-[#52525B]">
                        <tr>
                          <th className="px-4 py-2 font-semibold">File path</th>
                          <th className="px-4 py-2 font-semibold text-right">Size</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E4E4E0]">
                        {manifest.files.slice(0, 12).map((file) => (
                          <tr key={file.path}>
                            <td className="px-4 py-2"><code className="font-mono break-all">{file.path}</code></td>
                            <td className="px-4 py-2 text-right font-mono">{formatBytes(file.size)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {manifest.files.length > 12 && (
                      <div className="px-4 py-2 text-xs text-[#52525B] bg-[#F7F6F3]">
                        Showing 12 of {manifest.files.length} files. Download the JSON dossier for the full manifest.
                      </div>
                    )}
                  </div>
                </section>
              )}

              <section className="grid md:grid-cols-2 gap-5 text-[13.5px]">
                <div className="border border-[#E4E4E0] rounded-lg p-4">
                  <div className="rule-label text-[#78716C]">Payload Digest SHA 256</div>
                  <code className="mt-2 block font-mono text-[12px] break-all text-[#181A20]">{receipt.payloadSha256}</code>
                </div>
                <div className="border border-[#E4E4E0] rounded-lg p-4">
                  <div className="rule-label text-[#78716C]">Dossier Signature</div>
                  <code className="mt-2 block font-mono text-[12px] break-all text-[#181A20]">{receipt.hmacSignature}</code>
                </div>
                {manifest && (
                  <div className="border border-[#E4E4E0] rounded-lg p-4">
                    <div className="rule-label text-[#78716C]">Manifest Digest</div>
                    <code className="mt-2 block font-mono text-[12px] break-all text-[#1D4ED8]">{manifest.manifestSha256}</code>
                  </div>
                )}
                <div className="border border-[#E4E4E0] rounded-lg p-4">
                  <div className="rule-label text-[#78716C]">Hugging Face Response Digest</div>
                  <code className="mt-2 block font-mono text-[12px] break-all text-[#1D4ED8]">{payload.source.responseSha256}</code>
                </div>
              </section>

              <div className="flex flex-wrap gap-3 pt-2 border-t border-[#E4E4E0]">
                <button type="button" onClick={handleDownload} className="mt-5 cursor-pointer inline-flex items-center gap-2 rounded-lg bg-[#181A20] hover:bg-[#1D4ED8] text-[#FCFCFB] px-4 py-2.5 text-sm font-semibold transition-colors">
                  <Download className="w-4 h-4" />
                  <span>Download JSON</span>
                </button>
                <button type="button" onClick={handleCopy} className="mt-5 cursor-pointer inline-flex items-center gap-2 rounded-lg border border-[#181A20] text-[#181A20] hover:bg-[#F1F0EC] px-4 py-2.5 text-sm font-semibold transition-colors">
                  <Copy className="w-4 h-4" />
                  <span>{copied ? "Link Copied" : "Copy Link"}</span>
                </button>
                <Link href={"/verify?id=" + payload.id} className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-[#FCFCFB] px-4 py-2.5 text-sm font-semibold transition-colors">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Verify this Dossier</span>
                </Link>
              </div>
            </div>
          </article>
        )}
      </main>
      <Footer />
    </div>
  );
}
