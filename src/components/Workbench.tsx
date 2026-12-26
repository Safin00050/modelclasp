"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BadgeCheck, Boxes, Loader2, Swords } from "lucide-react";
import type { ModelManifest, ModelSnapshot } from "@/lib/types";
import { Hero } from "./Hero";
import { MbomTab } from "./MbomTab";
import { BattleTab } from "./BattleTab";
import { BadgeTab } from "./BadgeTab";

type TabId = "mbom" | "battle" | "badge";

const TABS: Array<{ id: TabId; index: string; label: string; hint: string; icon: React.ReactNode }> = [
  { id: "mbom", index: "01", label: "AI Bill of Materials", hint: "Weight tree and MBOM export", icon: <Boxes className="w-5 h-5" /> },
  { id: "battle", index: "02", label: "Head to Head Model Battle", hint: "Compare two live models", icon: <Swords className="w-5 h-5" /> },
  { id: "badge", index: "03", label: "Badge Studio", hint: "Embeddable provenance badge", icon: <BadgeCheck className="w-5 h-5" /> },
];

export function Workbench() {
  const [model, setModel] = useState<ModelSnapshot | null>(null);
  const [manifest, setManifest] = useState<ModelManifest | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>("mbom");

  const inspect = useCallback(async (modelId: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/inspect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ modelId }),
      });
      const data = (await res.json()) as { ok: boolean; model?: ModelSnapshot; manifest?: ModelManifest; error?: string };
      if (!res.ok || !data.ok || !data.model || !data.manifest) throw new Error(data.error || "Model inspection failed.");
      setModel(data.model);
      setManifest(data.manifest);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Model inspection failed.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void inspect("deepseek-ai/DeepSeek-R1");
  }, [inspect]);

  const openModel = (modelId: string) => {
    void inspect(modelId);
    document.getElementById("workbench")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <main className="relative z-10 flex-1">
      <Hero model={model} manifest={manifest} loading={loading} onInspect={openModel} />

      <section id="workbench" className="relative z-10 w-full px-4 sm:px-8 lg:px-12 pt-6 scroll-mt-24">
        <div className="max-w-[1400px] mx-auto">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 border-b border-[#181A20]/15 pb-5">
            <div>
              <div className="rule-label text-[#1D4ED8]">Interactive Studio</div>
              <h2 className="font-display text-[34px] sm:text-[44px] leading-tight font-medium text-[#181A20] mt-1">AI Provenance Workbench</h2>
            </div>
            {model && (
              <div className="text-sm text-[#52525B]">
                Inspecting <span className="font-semibold text-[#181A20]">{model.displayName}</span> at commit{" "}
                <code className="font-mono text-[12.5px] text-[#1D4ED8]">{model.commitSha.slice(0, 12)}</code>
              </div>
            )}
          </div>

          <div role="tablist" aria-label="Workbench tools" className="mt-6 grid md:grid-cols-3 gap-2 rounded-2xl border border-[#181A20]/15 bg-[#ECEBE7] p-2">
            {TABS.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setTab(item.id)}
                  className={"cursor-pointer text-left rounded-xl px-4 py-3.5 flex items-center gap-3.5 border transition-all " + (active ? "bg-[#181A20] border-[#181A20] text-[#FCFCFB] shadow-[0_12px_24px_-16px_rgba(28,21,36,0.8)]" : "bg-transparent border-transparent text-[#181A20] hover:bg-[#FCFCFB]/70")}
                >
                  <span className={"font-display italic text-[22px] " + (active ? "text-[#93C5FD]" : "text-[#1D4ED8]")}>{item.index}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] sm:text-[16px] font-semibold leading-tight">{item.label}</span>
                    <span className={"block text-[12.5px] mt-0.5 " + (active ? "text-[#B8BCC6]" : "text-[#71717A]")}>{item.hint}</span>
                  </span>
                  <span className={active ? "text-[#93C5FD]" : "text-[#78716C]"}>{item.icon}</span>
                </button>
              );
            })}
          </div>

          {error && (
            <div className="mt-5 rounded-xl border border-[#1D4ED8]/40 bg-[#1D4ED8]/8 px-4 py-3 text-sm text-[#1E3A8A]">{error}</div>
          )}

          <div key={tab} className="mt-6 stagger-panel">
            {tab === "battle" ? (
              <BattleTab />
            ) : model && manifest ? (
              tab === "mbom" ? <MbomTab key={model.modelId + model.commitSha} model={model} manifest={manifest} /> : <BadgeTab model={model} />
            ) : (
              <div className="paper-card rounded-2xl p-10 flex items-center justify-center gap-2 text-[#52525B]">
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                <span>{loading ? "Loading the live repository manifest" : "Inspect a model to open this tool"}</span>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="relative z-10 w-full px-4 sm:px-8 lg:px-12 mt-20">
        <div className="max-w-[1400px] mx-auto plum-panel rounded-3xl px-6 sm:px-12 py-10 sm:py-14 grid md:grid-cols-[1fr_1.2fr] gap-8 items-center">
          <div>
            <div className="rule-label text-[#93C5FD]">Independent verification</div>
            <h2 className="font-display text-[32px] sm:text-[40px] leading-tight font-medium mt-2">Anyone can check a sealed dossier</h2>
          </div>
          <div>
            <p className="text-[16px] leading-7 text-[#B8BCC6]">
              Every dossier carries a payload digest and a signature. Paste the dossier JSON or its ID into the verifier to confirm it is authentic, or alter one field to watch the check fail.
            </p>
            <a href="/verify" className="mt-5 inline-flex items-center rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-[#FCFCFB] px-5 py-3 text-[15px] font-semibold transition-colors">
              Open Verify Dossier
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}
