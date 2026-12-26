"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, Loader2, Search } from "lucide-react";
import type { ModelManifest, ModelSnapshot } from "@/lib/types";
import { HuggingFaceIcon, ProviderIcon } from "./ProviderIcon";

export const FRONTIER = [
  { modelId: "deepseek-ai/DeepSeek-R1", label: "DeepSeek R1" },
  { modelId: "meta-llama/Llama-3.1-8B-Instruct", label: "Llama 3.1 8B Instruct" },
  { modelId: "Qwen/Qwen2.5-72B-Instruct", label: "Qwen 2.5 72B Instruct" },
  { modelId: "mistralai/Mistral-7B-Instruct-v0.3", label: "Mistral 7B Instruct" },
  { modelId: "google/gemma-2-9b-it", label: "Gemma 2 9B IT" },
  { modelId: "microsoft/phi-4", label: "Phi 4" },
];

const ROTATING = ["provenance", "licensing", "weights", "origin", "lineage"];

export function formatBytes(bytes: number): string {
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

export function formatCount(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}

function RotatingWord() {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setIndex((i) => (i + 1) % ROTATING.length), 2600);
    return () => clearInterval(timer);
  }, []);
  return (
    <span className="relative inline-block italic text-[#1D4ED8]">
      <span key={ROTATING[index]} className="animate-word-swap">{ROTATING[index]}</span>
    </span>
  );
}

function MeshArt({ px, py }: { px: number; py: number }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 400 400"
      className="absolute -inset-10 w-[calc(100%+5rem)] h-[calc(100%+5rem)] pointer-events-none opacity-70"
      style={{ transform: "translate3d(" + px * -14 + "px, " + py * -14 + "px, 0)", transition: "transform 0.3s ease-out" }}
    >
      <g className="animate-mesh-spin" stroke="#181A20" strokeOpacity="0.16" fill="none">
        <polygon points="200,30 347,115 347,285 200,370 53,285 53,115" strokeWidth="1" />
        <polygon points="200,70 312,135 312,265 200,330 88,265 88,135" strokeWidth="1" />
        <line x1="200" y1="30" x2="200" y2="370" />
        <line x1="53" y1="115" x2="347" y2="285" />
        <line x1="347" y1="115" x2="53" y2="285" />
      </g>
      <g className="animate-mesh-spin-rev" stroke="#1D4ED8" strokeOpacity="0.35" fill="none">
        <rect x="120" y="120" width="160" height="160" transform="rotate(45 200 200)" strokeWidth="1" />
        <circle cx="200" cy="200" r="140" strokeDasharray="3 9" />
      </g>
    </svg>
  );
}

export function Hero({
  model,
  manifest,
  loading,
  onInspect,
}: {
  model: ModelSnapshot | null;
  manifest: ModelManifest | null;
  loading: boolean;
  onInspect: (modelId: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const stageRef = useRef<HTMLDivElement | null>(null);

  const handleMove = (event: React.MouseEvent<HTMLDivElement>) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    setParallax({
      x: (event.clientX - rect.left) / rect.width - 0.5,
      y: (event.clientY - rect.top) / rect.height - 0.5,
    });
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (query.trim()) onInspect(query.trim());
  };

  return (
    <section className="relative z-10 w-full px-4 sm:px-8 lg:px-12 pt-10 sm:pt-16 pb-12">
      <div className="grid lg:grid-cols-[1.08fr_0.92fr] gap-10 lg:gap-14 items-center max-w-[1400px] mx-auto">
        <div>
          <div className="flex items-center gap-3 mb-6">
            <span className="eyebrow-dot" aria-hidden="true" />
            <span className="rule-label text-[#1D4ED8]">Cryptographic AI Model Bill of Materials</span>
          </div>
          <h1 className="font-display text-[44px] leading-[1.02] sm:text-[64px] lg:text-[76px] font-medium tracking-[-0.02em] text-[#181A20]">
            Every model deserves a signed record of its <RotatingWord />
          </h1>
          <p className="mt-6 text-[17px] sm:text-[19px] leading-8 text-[#3F3F46] max-w-xl">
            A Model Bill of Materials lists exactly what an AI release contains: the weight shards, tokenizer and configuration files, the license, and the Git commit that pins them together. Modelclasp reads that record live from Hugging Face and seals it into a dossier anyone can verify.
          </p>

          <form onSubmit={submit} className="mt-8 paper-card rounded-xl p-2 flex flex-col sm:flex-row gap-2 max-w-2xl">
            <label className="flex items-center gap-3 flex-1 px-3">
              <Search className="w-5 h-5 text-[#78716C] shrink-0" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search any Hugging Face model"
                aria-label="Hugging Face model ID"
                className="w-full bg-transparent py-3 font-mono text-[13px] sm:text-[14px] text-[#181A20] placeholder:font-sans placeholder:text-[#8A8A85] focus:outline-none"
              />
            </label>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#181A20] hover:bg-[#1D4ED8] text-[#FCFCFB] px-5 py-3 text-[15px] font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
              <span>Inspect Model</span>
            </button>
          </form>

          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[14px]">
            <span className="rule-label text-[#78716C]">Frontier releases</span>
            {FRONTIER.map((item) => (
              <button
                key={item.modelId}
                type="button"
                onClick={() => onInspect(item.modelId)}
                className={"cursor-pointer rounded-full border px-3 py-1 text-[13px] transition-colors " + (model?.modelId === item.modelId ? "border-[#1D4ED8] bg-[#1D4ED8]/10 text-[#1D4ED8]" : "border-[#181A20]/15 bg-[#FCFCFB]/70 text-[#181A20] hover:border-[#1D4ED8] hover:text-[#1D4ED8]")}
              >
                <span className="inline-flex items-center gap-1.5"><ProviderIcon modelId={item.modelId} size={15} />{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div
          ref={stageRef}
          onMouseMove={handleMove}
          onMouseLeave={() => setParallax({ x: 0, y: 0 })}
          className="relative pt-12 pb-12 px-2 sm:px-6 flex items-center justify-center overflow-hidden lg:overflow-visible"
        >
          <MeshArt px={parallax.x} py={parallax.y} />

          <div
            className="absolute top-0 left-0 sm:left-0 animate-float-soft-delayed paper-card rounded-lg px-3.5 py-2.5 z-20"
            style={{ transform: "translate3d(" + parallax.x * 22 + "px, " + parallax.y * 22 + "px, 0)", transition: "transform 0.25s ease-out" }}
          >
            <div className="rule-label text-[#78716C]">Source</div>
            <div className="flex items-center gap-1.5 text-sm font-semibold text-[#181A20]"><HuggingFaceIcon size={16} /><span>Hugging Face Hub</span></div>
          </div>

          <div
            className="relative z-10 w-full max-w-[440px] plum-panel rounded-2xl overflow-hidden"
            style={{
              transform: "perspective(1200px) rotateY(" + parallax.x * 8 + "deg) rotateX(" + parallax.y * -8 + "deg) translate3d(" + parallax.x * 10 + "px, " + parallax.y * 10 + "px, 0)",
              transition: "transform 0.25s ease-out",
            }}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#FCFCFB]/10">
              <span className="rule-label text-[#93C5FD]">AI Dossier Snapshot</span>
              <span className="inline-flex items-center gap-1.5 text-xs text-[#FCFCFB]/80">
                <span className="h-1.5 w-1.5 rounded-full bg-[#4ADE80]" />
                Live record
              </span>
            </div>
            <div className="px-6 pt-5 pb-6">
              {model ? (
                <>
                  <div className="flex items-center gap-3"><span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#FCFCFB]"><ProviderIcon modelId={model.modelId} size={24} /></span><div className="font-display text-[30px] leading-tight font-medium">{model.displayName}</div></div>
                  <div className="mt-1 text-sm text-[#B8BCC6]">Published by {model.organizationLabel}</div>
                  <code className="mt-3 inline-block font-mono text-[12px] text-[#93C5FD] bg-[#FCFCFB]/5 border border-[#FCFCFB]/10 rounded px-2 py-1 break-all">
                    {model.modelId}
                  </code>

                  <dl className="mt-5 divide-y divide-[#FCFCFB]/10 border-y border-[#FCFCFB]/10">
                    <div className="py-3 flex items-center justify-between gap-4">
                      <dt className="text-sm text-[#B8BCC6]">Commit SHA</dt>
                      <dd><code className="sha-pill font-mono text-[13px] text-[#FCFCFB]">{model.commitSha ? model.commitSha.slice(0, 12) : "Unavailable"}</code></dd>
                    </div>
                    <div className="py-3 flex items-center justify-between gap-4">
                      <dt className="text-sm text-[#B8BCC6]">Safetensors Shard Count</dt>
                      <dd className="font-mono text-[15px] text-[#FCFCFB]">{manifest ? manifest.safetensorsShardCount : "0"}</dd>
                    </div>
                    <div className="py-3 flex items-center justify-between gap-4">
                      <dt className="text-sm text-[#B8BCC6]">License</dt>
                      <dd className="text-[15px] font-semibold text-[#FCFCFB] text-right">{model.licenseLabel}</dd>
                    </div>
                    <div className="py-3 flex items-center justify-between gap-4">
                      <dt className="text-sm text-[#B8BCC6]">30 Day Adoption</dt>
                      <dd className="font-mono text-[15px] text-[#FCFCFB]">{formatCount(model.downloads)} downloads</dd>
                    </div>
                  </dl>

                  <div className="mt-5 flex items-center justify-between gap-3">
                    <span className={"inline-flex items-center rounded-md px-2.5 py-1 text-xs font-semibold " + (model.gated === false ? "bg-[#15803D] text-[#FCFCFB]" : "bg-[#1D4ED8] text-[#FCFCFB]")}>
                      {model.gatedLabel}
                    </span>
                    <span className="text-xs text-[#B8BCC6]">{manifest ? manifest.fileCount + " files, " + formatBytes(manifest.totalBytes) : ""}</span>
                  </div>
                </>
              ) : (
                <div className="py-16 text-center text-[#B8BCC6] flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Reading the live Hugging Face record</span>
                </div>
              )}
            </div>
          </div>

          <div
            className="absolute bottom-0 right-0 sm:right-0 animate-float-soft paper-card rounded-lg px-3.5 py-2.5 z-20"
            style={{ transform: "translate3d(" + parallax.x * 28 + "px, " + parallax.y * 28 + "px, 0)", transition: "transform 0.25s ease-out" }}
          >
            <div className="rule-label text-[#78716C]">Seal</div>
            <div className="text-sm font-semibold text-[#1D4ED8]">Primus zkTLS ready</div>
          </div>
        </div>
      </div>
    </section>
  );
}
