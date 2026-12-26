"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Check, Copy } from "lucide-react";
import type { ModelSnapshot } from "@/lib/types";

type Theme = "espresso" | "ivory" | "coral";
type Format = "pill" | "card";
type Output = "markdown" | "html" | "svg";

const THEMES: Array<{ id: Theme; label: string; swatch: string }> = [
  { id: "espresso", label: "Graphite Dark", swatch: "#181A20" },
  { id: "ivory", label: "Clean White", swatch: "#FCFCFB" },
  { id: "coral", label: "Cobalt Blue", swatch: "#1D4ED8" },
];

const FORMATS: Array<{ id: Format; label: string }> = [
  { id: "pill", label: "Compact Pill" },
  { id: "card", label: "Detailed Card" },
];

const OUTPUTS: Array<{ id: Output; label: string }> = [
  { id: "markdown", label: "Markdown" },
  { id: "html", label: "HTML" },
  { id: "svg", label: "SVG" },
];

function Choice<T extends string>({ title, options, value, onChange }: { title: string; options: Array<{ id: T; label: string; swatch?: string }>; value: T; onChange: (v: T) => void }) {
  return (
    <div>
      <div className="rule-label text-[#78716C] mb-2.5">{title}</div>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const active = option.id === value;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => onChange(option.id)}
              aria-pressed={active}
              className={"cursor-pointer inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-[14px] font-semibold transition-colors " + (active ? "border-[#181A20] bg-[#181A20] text-[#FCFCFB]" : "border-[#E4E4E0] bg-[#FCFCFB] text-[#181A20] hover:border-[#181A20]")}
            >
              {option.swatch && <span className="h-3.5 w-3.5 rounded-sm border border-[#FCFCFB]/40" style={{ background: option.swatch }} />}
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function BadgeTab({ model }: { model: ModelSnapshot }) {
  const [theme, setTheme] = useState<Theme>("espresso");
  const [format, setFormat] = useState<Format>("pill");
  const [output, setOutput] = useState<Output>("markdown");
  const [origin, setOrigin] = useState("");
  const [svgText, setSvgText] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const badgePath = "/api/badge?model=" + encodeURIComponent(model.modelId) + "&theme=" + theme + "&format=" + format;
  const badgeUrl = (origin || "") + badgePath;
  const modelPage = "https://huggingface.co/" + model.modelId;

  useEffect(() => {
    let cancelled = false;
    fetch(badgePath)
      .then((res) => res.text())
      .then((text) => {
        if (!cancelled) setSvgText(text);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [badgePath]);

  const code = useMemo(() => {
    const alt = model.displayName + " verified by Modelclasp and Primus zkTLS";
    if (output === "markdown") return "[![" + alt + "](" + badgeUrl + ")](" + modelPage + ")";
    if (output === "html") return '<a href="' + modelPage + '"><img src="' + badgeUrl + '" alt="' + alt + '" /></a>';
    return svgText;
  }, [output, badgeUrl, model.displayName, modelPage, svgText]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      const area = document.createElement("textarea");
      area.value = code;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="animate-tab-in grid lg:grid-cols-[0.9fr_1.1fr] gap-6">
      <section className="paper-card rounded-2xl p-5 sm:p-7 space-y-6 min-w-0">
        <div>
          <div className="rule-label text-[#1D4ED8]">Badge Studio</div>
          <h3 className="font-display text-[26px] sm:text-[30px] font-medium mt-1 text-[#181A20]">Design a provenance badge</h3>
          <p className="mt-2 text-[14.5px] leading-6 text-[#3F3F46]">
            Configure a live trust badge for a GitHub README, a Hugging Face model card, or a documentation site. The badge reads {model.displayName} directly from the hub each time it loads.
          </p>
        </div>
        <Choice title="Badge Theme" options={THEMES} value={theme} onChange={setTheme} />
        <Choice title="Badge Format" options={FORMATS} value={format} onChange={setFormat} />
        <Choice title="Output Code" options={OUTPUTS} value={output} onChange={setOutput} />

        <dl className="text-sm divide-y divide-[#E4E4E0] border-y border-[#E4E4E0]">
          <div className="py-2.5 flex justify-between gap-3"><dt className="text-[#52525B]">Model</dt><dd className="font-semibold text-right">{model.displayName}</dd></div>
          <div className="py-2.5 flex justify-between gap-3"><dt className="text-[#52525B]">Short Commit SHA</dt><dd><code className="font-mono">{model.commitSha.slice(0, 8)}</code></dd></div>
          <div className="py-2.5 flex justify-between gap-3"><dt className="text-[#52525B]">License</dt><dd className="font-semibold text-right">{model.licenseLabel}</dd></div>
        </dl>
      </section>

      <div className="space-y-6 min-w-0">
        <section className="plum-panel rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#FCFCFB]/10 flex items-center justify-between">
            <span className="rule-label text-[#93C5FD]">Live Badge Preview</span>
            <span className="text-xs text-[#B8BCC6]">Rendered from the live hub record</span>
          </div>
          <div
            className="p-8 sm:p-12 flex items-center justify-center min-h-[240px]"
            style={{
              backgroundColor: "#1F232B",
              backgroundImage: "linear-gradient(to right, rgba(252,249,244,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(252,249,244,0.05) 1px, transparent 1px)",
              backgroundSize: "24px 24px",
            }}
          >
            <img
              key={badgePath}
              src={badgePath}
              alt={model.displayName + " provenance badge"}
              className={"max-w-full h-auto " + (format === "card" ? "w-[380px]" : "")}
              style={{ filter: "drop-shadow(0 18px 30px rgba(0,0,0,0.35))" }}
            />
          </div>
        </section>

        <section className="paper-card rounded-2xl overflow-hidden">
          <div className="px-5 sm:px-6 py-3.5 border-b border-[#E4E4E0] flex items-center justify-between gap-3">
            <span className="rule-label text-[#78716C]">{OUTPUTS.find((item) => item.id === output)?.label} Embed Code</span>
            <button
              type="button"
              onClick={copy}
              className={"cursor-pointer inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-semibold transition-colors " + (copied ? "bg-[#15803D] text-[#FCFCFB]" : "bg-[#181A20] text-[#FCFCFB] hover:bg-[#1D4ED8]")}
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? "Copied" : "Copy Code"}</span>
            </button>
          </div>
          <pre className="file-scroll max-h-[260px] overflow-auto px-5 sm:px-6 py-4 bg-[#F7F6F3]"><code className="font-mono text-[12.5px] leading-6 text-[#181A20] whitespace-pre-wrap break-all">{code}</code></pre>
        </section>
      </div>
    </div>
  );
}
