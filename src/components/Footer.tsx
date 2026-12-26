import React from "react";
import { ModelclaspLogo } from "./ModelclaspLogo";

export function Footer() {
  return (
    <footer className="relative z-10 mt-20 border-t border-[#181A20]/15 bg-[#F1F0EC]">
      <div className="w-full px-4 sm:px-8 lg:px-12 py-10 grid gap-8 md:grid-cols-[1.3fr_1fr_auto] md:items-center">
        <div className="flex items-start gap-3">
          <ModelclaspLogo size={38} />
          <div>
            <div className="font-display text-xl font-semibold text-[#181A20]">Modelclasp</div>
            <p className="mt-1 text-sm text-[#52525B] max-w-sm">
              Cryptographic AI model bills of materials, pinned to the exact Hugging Face commit.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="rule-label text-[#78716C]">Built for</span>
          <img src="/brand/primus-logo.svg" alt="Primus Labs" width={112} height={26} className="h-6 w-auto" />
        </div>

        <div className="flex items-center gap-2.5">
          <a
            href="https://medium.com/@primuslabs"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Primus Labs Medium"
            className="w-10 h-10 rounded-md bg-[#181A20] hover:bg-[#1D4ED8] flex items-center justify-center transition-colors"
          >
            <img src="/social/medium.svg" alt="Medium" width={18} height={18} className="w-[18px] h-[18px]" />
          </a>
          <a
            href="https://discord.com/invite/pdrNxRrApX"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Primus Labs Discord"
            className="w-10 h-10 rounded-md bg-[#FCFCFB] border border-[#E4E4E0] hover:border-[#1D4ED8] flex items-center justify-center transition-colors"
          >
            <img src="/social/discord.svg" alt="Discord" width={18} height={18} className="w-[18px] h-[18px]" />
          </a>
          <a
            href="https://x.com/primus_labs"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Primus Labs X"
            className="w-10 h-10 rounded-md bg-[#181A20] hover:bg-[#1D4ED8] flex items-center justify-center transition-colors"
          >
            <img src="/social/x.svg" alt="X" width={18} height={18} className="w-[18px] h-[18px]" />
          </a>
        </div>
      </div>
    </footer>
  );
}
