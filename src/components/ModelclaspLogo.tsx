import React from "react";

export function ModelclaspLogo({ size = 36, showWordmark = false, tone = "dark" }: { size?: number; showWordmark?: boolean; tone?: "dark" | "light" }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <img src="/brand/modelclasp-mark.svg" alt="Modelclasp" width={size} height={size} style={{ width: size, height: size }} className="shrink-0" />
      {showWordmark && (
        <span className="flex flex-col leading-none">
          <span className={"font-display text-[22px] font-semibold tracking-tight " + (tone === "light" ? "text-[#FCFCFB]" : "text-[#181A20]")}>
            Modelclasp
          </span>
          <span className={"mt-1 text-[10.5px] font-medium uppercase tracking-[0.18em] " + (tone === "light" ? "text-[#B8BCC6]" : "text-[#78716C]")}>
            AI Provenance Lab
          </span>
        </span>
      )}
    </span>
  );
}
