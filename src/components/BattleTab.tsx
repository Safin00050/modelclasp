"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeftRight, Loader2, Stamp } from "lucide-react";
import type { ComparisonVerdict, ModelManifest, ModelSnapshot, SignedModelclaspReceipt } from "@/lib/types";
import { FRONTIER, formatBytes, formatCount } from "./Hero";
import { ProviderIcon } from "./ProviderIcon";

interface Side {
  model: ModelSnapshot;
  manifest: ModelManifest;
}

interface PairResult {
  ok: boolean;
  a?: Side;
  b?: Side;
  verdict?: ComparisonVerdict;
  error?: string;
}

function ModelPicker({ label, value, onChange, tone }: { label: string; value: string; onChange: (v: string) => void; tone: "a" | "b" }) {
  return (
    <div className="paper-card rounded-xl p-4">
      <div className="flex items-center gap-2">
        <span className={"inline-flex h-6 w-6 items-center justify-center rounded-md text-xs font-bold text-[#FCFCFB] " + (tone === "a" ? "bg-[#1D4ED8]" : "bg-[#15803D]")}>{label}</span>
        <span className="rule-label text-[#78716C]">Model {label}</span>
      </div>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={"Model " + label + " Hugging Face ID"}
        placeholder="owner/model"
        className="mt-3 w-full rounded-lg border border-[#E4E4E0] bg-[#F7F6F3] px-3 py-2.5 font-mono text-[13.5px] text-[#181A20] focus:outline-none focus:border-[#1D4ED8]"
      />
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {FRONTIER.map((item) => (
          <button
            key={item.modelId}
            type="button"
            onClick={() => onChange(item.modelId)}
            className={"cursor-pointer rounded-md border px-2 py-1 text-[12px] transition-colors " + (value === item.modelId ? "border-[#181A20] bg-[#181A20] text-[#FCFCFB]" : "border-[#E4E4E0] text-[#3F3F46] hover:border-[#181A20]")}
          >
            <span className="inline-flex items-center gap-1.5"><ProviderIcon modelId={item.modelId} size={14} />{item.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function CompareBar({ label, a, b, format }: { label: string; a: number; b: number; format: (n: number) => string }) {
  const max = Math.max(a, b, 1);
  const [grown, setGrown] = useState(false);
  useEffect(() => {
    setGrown(false);
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => setGrown(true)));
    return () => cancelAnimationFrame(frame);
  }, [a, b]);
  return (
    <div className="py-4 border-b border-[#E4E4E0] last:border-b-0">
      <div className="rule-label text-[#78716C] mb-3">{label}</div>
      <div className="space-y-2.5">
        {[
          { value: a, color: "#1D4ED8", tag: "A" },
          { value: b, color: "#15803D", tag: "B" },
        ].map((row) => (
          <div key={row.tag} className="grid grid-cols-[22px_1fr_auto] items-center gap-3">
            <span className="text-xs font-bold" style={{ color: row.color }}>{row.tag}</span>
            <div className="h-3.5 rounded-sm bg-[#F1F0EC] overflow-hidden">
              <div className="bar-grow h-full rounded-sm" style={{ width: (grown ? Math.max(2, (row.value / max) * 100) : 0) + "%", background: row.color }} />
            </div>
            <span className="font-mono text-[13px] text-[#181A20] min-w-[84px] text-right">{format(row.value)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function BattleTab() {
  const [idA, setIdA] = useState("deepseek-ai/DeepSeek-R1");
  const [idB, setIdB] = useState("meta-llama/Llama-3.1-8B-Instruct");
  const [result, setResult] = useState<PairResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sealing, setSealing] = useState(false);
  const [sealed, setSealed] = useState<SignedModelclaspReceipt | null>(null);

  const runCompare = useCallback(async (a: string, b: string) => {
    setLoading(true);
    setError(null);
    setSealed(null);
    try {
      const res = await fetch("/api/compare-pair", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ modelA: a, modelB: b }),
      });
      const data = (await res.json()) as PairResult;
      if (!res.ok || !data.ok || !data.a || !data.b) throw new Error(data.error || "Comparison failed.");
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Comparison failed.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void runCompare("deepseek-ai/DeepSeek-R1", "meta-llama/Llama-3.1-8B-Instruct");
  }, [runCompare]);

  const swap = () => {
    setIdA(idB);
    setIdB(idA);
  };

  const seal = async () => {
    setSealing(true);
    setError(null);
    try {
      const res = await fetch("/api/attest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ modelId: idA, counterpartId: idB, kind: "comparison" }),
      });
      const data = (await res.json()) as { ok: boolean; receipt?: SignedModelclaspReceipt; error?: string };
      if (!res.ok || !data.ok || !data.receipt) throw new Error(data.error || "Could not seal the comparison.");
      setSealed(data.receipt);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not seal the comparison.");
    } finally {
      setSealing(false);
    }
  };

  const a = result?.a;
  const b = result?.b;
  const verdict = result?.verdict;

  const rows: Array<{ label: string; a: React.ReactNode; b: React.ReactNode }> = a && b ? [
    { label: "Publisher", a: a.model.organizationLabel, b: b.model.organizationLabel },
    { label: "License", a: a.model.licenseLabel, b: b.model.licenseLabel },
    { label: "Access", a: a.model.gatedLabel, b: b.model.gatedLabel },
    { label: "Parameters", a: a.model.parameterLabel, b: b.model.parameterLabel },
    { label: "Library", a: a.model.libraryLabel, b: b.model.libraryLabel },
    { label: "Task", a: a.model.pipelineLabel, b: b.model.pipelineLabel },
    { label: "Repository Files", a: formatCount(a.manifest.fileCount), b: formatCount(b.manifest.fileCount) },
    { label: "Repository Size", a: formatBytes(a.manifest.totalBytes), b: formatBytes(b.manifest.totalBytes) },
    { label: "Last Updated", a: a.model.lastModifiedLabel, b: b.model.lastModifiedLabel },
  ] : [];

  return (
    <div className="animate-tab-in space-y-6">
      <div className="grid md:grid-cols-[1fr_auto_1fr] gap-4 items-stretch">
        <ModelPicker label="A" value={idA} onChange={setIdA} tone="a" />
        <div className="flex md:flex-col items-center justify-center gap-2">
          <button type="button" onClick={swap} title="Swap models" className="cursor-pointer h-11 w-11 rounded-full border border-[#181A20]/20 bg-[#FCFCFB] hover:bg-[#181A20] hover:text-[#FCFCFB] flex items-center justify-center transition-colors">
            <ArrowLeftRight className="w-4 h-4" />
          </button>
        </div>
        <ModelPicker label="B" value={idB} onChange={setIdB} tone="b" />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => runCompare(idA, idB)}
          disabled={loading}
          className="cursor-pointer inline-flex items-center gap-2 rounded-lg bg-[#181A20] hover:bg-[#1D4ED8] text-[#FCFCFB] px-5 py-3 text-[15px] font-semibold transition-colors disabled:opacity-60"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowLeftRight className="w-4 h-4" />}
          <span>Run Head to Head</span>
        </button>
        {error && <span className="text-sm text-[#1E40AF]">{error}</span>}
      </div>

      {a && b && verdict && (
        <div className="grid lg:grid-cols-[1.1fr_0.9fr] gap-6">
          <section className="paper-card rounded-2xl overflow-hidden min-w-0">
            <div className="grid grid-cols-[0.8fr_1fr_1fr] border-b border-[#E4E4E0]">
              <div className="px-4 sm:px-6 py-4 rule-label text-[#78716C] self-end">Comparison Matrix</div>
              <div className="px-3 sm:px-5 py-4 border-l border-[#E4E4E0] bg-[#1D4ED8]/8">
                <div className="text-xs font-bold text-[#1D4ED8]">MODEL A</div>
                <div className="mt-1 flex items-center gap-2"><span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#FCFCFB] border border-[#E4E4E0]"><ProviderIcon modelId={a.model.modelId} size={19} /></span><div className="font-display text-[19px] sm:text-[22px] leading-tight font-medium text-[#181A20]">{a.model.displayName}</div></div>
              </div>
              <div className="px-3 sm:px-5 py-4 border-l border-[#E4E4E0] bg-[#15803D]/8">
                <div className="text-xs font-bold text-[#15803D]">MODEL B</div>
                <div className="mt-1 flex items-center gap-2"><span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#FCFCFB] border border-[#E4E4E0]"><ProviderIcon modelId={b.model.modelId} size={19} /></span><div className="font-display text-[19px] sm:text-[22px] leading-tight font-medium text-[#181A20]">{b.model.displayName}</div></div>
              </div>
            </div>
            {rows.map((row) => (
              <div key={row.label} className="grid grid-cols-[0.8fr_1fr_1fr] border-b border-[#E4E4E0] last:border-b-0 text-[13.5px] sm:text-[14.5px]">
                <div className="px-4 sm:px-6 py-3 text-[#52525B]">{row.label}</div>
                <div className="px-3 sm:px-5 py-3 border-l border-[#E4E4E0] font-semibold text-[#181A20] break-words">{row.a}</div>
                <div className="px-3 sm:px-5 py-3 border-l border-[#E4E4E0] font-semibold text-[#181A20] break-words">{row.b}</div>
              </div>
            ))}
          </section>

          <div className="space-y-6 min-w-0">
            <section className="paper-card rounded-2xl px-5 sm:px-6 py-3">
              <CompareBar label="30 Day Downloads" a={a.model.downloads} b={b.model.downloads} format={formatCount} />
              <CompareBar label="Community Likes" a={a.model.likes} b={b.model.likes} format={formatCount} />
              <CompareBar label="Safetensors File Count" a={a.manifest.safetensorsShardCount} b={b.manifest.safetensorsShardCount} format={formatCount} />
            </section>

            <section className="plum-panel rounded-2xl p-5 sm:p-6">
              <div className="rule-label text-[#93C5FD]">License and Open Access Verdict</div>
              <ul className="mt-3 space-y-2.5 text-[14.5px] leading-6 text-[#FCFCFB]">
                <li>{verdict.licenseVerdict}</li>
                <li>{verdict.accessVerdict}</li>
                <li className="text-[#B8BCC6]">{verdict.adoptionLeader}</li>
                <li className="text-[#B8BCC6]">{verdict.weightFormatVerdict}</li>
              </ul>
              <div className="mt-5 pt-4 border-t border-[#FCFCFB]/10">
                <div className="rule-label text-[#93C5FD] mb-3">Pinned Commit SHA</div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <div className="text-xs text-[#B8BCC6] mb-1">Model A</div>
                    <code className="block font-mono text-[12px] break-all text-[#FCFCFB] bg-[#FCFCFB]/6 rounded px-2 py-1.5">{a.model.commitSha}</code>
                  </div>
                  <div>
                    <div className="text-xs text-[#B8BCC6] mb-1">Model B</div>
                    <code className="block font-mono text-[12px] break-all text-[#FCFCFB] bg-[#FCFCFB]/6 rounded px-2 py-1.5">{b.model.commitSha}</code>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={seal}
                disabled={sealing}
                className="mt-5 w-full cursor-pointer inline-flex items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-[#FCFCFB] px-4 py-3 text-[15px] font-semibold transition-colors disabled:opacity-60"
              >
                {sealing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Stamp className="w-4 h-4" />}
                <span>Seal Dual Model Comparison Proof</span>
              </button>
              {sealed && (
                <div className="mt-4 rounded-lg border border-[#4ADE80]/40 bg-[#4ADE80]/10 p-3 text-sm">
                  <div className="font-semibold text-[#86EFAC]">{sealed.payload.mode === "live" ? "Comparison proof sealed with Primus zkTLS" : "Comparison proof sealed in Preview Mode"}</div>
                  <div className="mt-1 text-[#FCFCFB]">Dossier ID <code className="font-mono">{sealed.payload.id}</code></div>
                  <Link href={"/r/" + sealed.payload.id} className="mt-2 inline-block font-semibold text-[#9DB4F5] hover:text-[#FCFCFB]">Open the comparison dossier</Link>
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
