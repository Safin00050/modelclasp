"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FileSearch, Loader2, ShieldAlert, ShieldCheck, Wand2 } from "lucide-react";
import { StudioBackdrop } from "@/components/StudioBackdrop";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import type { SignedModelclaspReceipt } from "@/lib/types";

interface VerifyResult {
  valid: boolean;
  reason: string;
  receipt?: SignedModelclaspReceipt | null;
  checks?: { structureValid: boolean; digestMatch: boolean; hmacValid: boolean; primusChecked: boolean; primusVerified: boolean };
}

function VerifyDesk() {
  const searchParams = useSearchParams();
  const [input, setInput] = useState("");
  const [loadingSample, setLoadingSample] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runVerification = async (rawText: string) => {
    setVerifying(true);
    setError(null);
    try {
      const trimmed = rawText.trim();
      if (!trimmed) throw new Error("Paste a dossier JSON or enter a dossier ID first.");
      let body: unknown;
      if (trimmed.startsWith("{")) body = JSON.parse(trimmed);
      else body = { receiptId: trimmed };
      const res = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as VerifyResult & { ok?: boolean; error?: string };
      if (!res.ok) throw new Error(data.error || "Verification request failed.");
      setResult(data);
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : "Paste a complete Modelclasp dossier or a dossier ID.");
    } finally {
      setVerifying(false);
    }
  };

  useEffect(() => {
    const id = searchParams.get("id");
    if (id) {
      setInput(id);
      void runVerification(id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleLoadSample = async () => {
    setLoadingSample(true);
    setError(null);
    try {
      const res = await fetch("/api/attest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ modelId: "deepseek-ai/DeepSeek-R1", kind: "mbom" }),
      });
      const data = (await res.json()) as { ok: boolean; receipt?: SignedModelclaspReceipt; error?: string };
      if (!res.ok || !data.ok || !data.receipt) throw new Error(data.error || "Could not prepare a sample dossier.");
      const formatted = JSON.stringify(data.receipt, null, 2);
      setInput(formatted);
      await runVerification(formatted);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not prepare a sample dossier.");
    } finally {
      setLoadingSample(false);
    }
  };

  const handleTamper = async () => {
    if (!input.trim()) {
      setError("Load a sample dossier first, then simulate a tamper.");
      return;
    }
    try {
      const trimmed = input.trim();
      let parsed: SignedModelclaspReceipt;
      if (trimmed.startsWith("{")) {
        parsed = JSON.parse(trimmed) as SignedModelclaspReceipt;
      } else {
        const res = await fetch("/api/receipt?id=" + encodeURIComponent(trimmed));
        const data = (await res.json()) as { ok: boolean; receipt?: SignedModelclaspReceipt };
        if (!data.ok || !data.receipt) throw new Error("missing");
        parsed = data.receipt;
      }
      if (parsed?.payload?.model) {
        parsed.payload.model.downloads = Number(parsed.payload.model.downloads || 0) + 1;
      }
      const modified = JSON.stringify(parsed, null, 2);
      setInput(modified);
      await runVerification(modified);
    } catch {
      setError("Could not read the current dossier to simulate a tamper.");
    }
  };

  const receipt = result?.receipt;

  return (
    <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-10 pb-8">
      <div className="grid lg:grid-cols-[0.8fr_1.2fr] gap-8 items-start">
        <div className="lg:sticky lg:top-28">
          <div className="flex items-center gap-3 mb-5">
            <span className="eyebrow-dot" aria-hidden="true" />
            <span className="rule-label text-[#1D4ED8]">Independent Check</span>
          </div>
          <h1 className="font-display text-[40px] sm:text-[52px] leading-[1.02] font-medium text-[#181A20]">Verify a sealed dossier</h1>
          <p className="mt-5 text-[16.5px] leading-7 text-[#3F3F46]">
            Paste any Modelclasp dossier JSON, or type its dossier ID. The verifier recomputes the payload digest and checks the signature, so a single altered field is enough to fail.
          </p>
          <ol className="mt-6 space-y-3 text-[14.5px] text-[#3F3F46]">
            <li className="flex gap-3"><span className="font-display italic text-[#1D4ED8] text-lg leading-6">01</span><span>Load a sample dossier or paste one you received.</span></li>
            <li className="flex gap-3"><span className="font-display italic text-[#1D4ED8] text-lg leading-6">02</span><span>Verify it to confirm the digest and signature match.</span></li>
            <li className="flex gap-3"><span className="font-display italic text-[#1D4ED8] text-lg leading-6">03</span><span>Simulate a tamper to see how an altered record is rejected.</span></li>
          </ol>
        </div>

        <div className="space-y-5">
          <section className="paper-card rounded-2xl overflow-hidden">
            <div className="px-5 sm:px-6 py-3.5 border-b border-[#E4E4E0] flex items-center justify-between">
              <span className="rule-label text-[#78716C]">Dossier JSON or Dossier ID</span>
            </div>
            <textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Paste dossier JSON or enter a dossier ID"
              aria-label="Dossier JSON or dossier ID"
              spellCheck={false}
              className="w-full min-h-[260px] bg-[#FCFCFB] px-5 sm:px-6 py-4 font-mono text-[12.5px] leading-6 text-[#181A20] placeholder:font-sans placeholder:text-[#8A8A85] focus:outline-none resize-y"
            />
            <div className="px-5 sm:px-6 py-4 border-t border-[#E4E4E0] bg-[#F7F6F3] flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => runVerification(input)}
                disabled={verifying}
                className="cursor-pointer inline-flex items-center gap-2 rounded-lg bg-[#181A20] hover:bg-[#1D4ED8] text-[#FCFCFB] px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {verifying ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                <span>Verify Dossier</span>
              </button>
              <button
                type="button"
                onClick={handleLoadSample}
                disabled={loadingSample}
                className="cursor-pointer inline-flex items-center gap-2 rounded-lg border border-[#181A20] text-[#181A20] hover:bg-[#F1F0EC] px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {loadingSample ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSearch className="w-4 h-4" />}
                <span>Load Sample Dossier</span>
              </button>
              <button
                type="button"
                onClick={handleTamper}
                className="cursor-pointer inline-flex items-center gap-2 rounded-lg border border-[#1D4ED8] text-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-[#FCFCFB] px-4 py-2.5 text-sm font-semibold transition-colors"
              >
                <Wand2 className="w-4 h-4" />
                <span>Simulate Tamper</span>
              </button>
            </div>
          </section>

          {error && <div className="rounded-xl border border-[#1D4ED8]/40 bg-[#1D4ED8]/8 px-4 py-3 text-sm text-[#1E3A8A]">{error}</div>}

          {result && (
            <section className={"rounded-2xl overflow-hidden border " + (result.valid ? "border-[#15803D]/40" : "border-[#1D4ED8]/50")}>
              <div className={"px-5 sm:px-6 py-5 flex items-start gap-3 text-[#FCFCFB] " + (result.valid ? "bg-[#15803D]" : "bg-[#1D4ED8]")}>
                {result.valid ? <ShieldCheck className="w-6 h-6 shrink-0 mt-0.5" /> : <ShieldAlert className="w-6 h-6 shrink-0 mt-0.5" />}
                <div>
                  <div className="font-display text-[24px] font-medium leading-tight">{result.valid ? "Authentic Dossier" : "Tampered or Invalid Dossier"}</div>
                  <p className="mt-1 text-sm text-[#FCFCFB]/90">{result.reason}</p>
                </div>
              </div>
              <div className="bg-[#FCFCFB] px-5 sm:px-6 py-5">
                {result.checks && (
                  <div className="grid sm:grid-cols-3 gap-3 text-sm">
                    {[
                      { label: "Payload structure", ok: result.checks.structureValid },
                      { label: "Digest match", ok: result.checks.digestMatch },
                      { label: "Signature match", ok: result.checks.hmacValid },
                    ].map((item) => (
                      <div key={item.label} className="border border-[#E4E4E0] rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-2">
                        <span className="text-[#52525B]">{item.label}</span>
                        <span className={"font-semibold " + (item.ok ? "text-[#15803D]" : "text-[#1D4ED8]")}>{item.ok ? "Passed" : "Failed"}</span>
                      </div>
                    ))}
                  </div>
                )}
                {receipt && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
                    <div className="text-[#3F3F46]">
                      <span className="font-semibold text-[#181A20]">{receipt.payload.model.displayName}</span>
                      {receipt.payload.counterpart ? " compared with " + receipt.payload.counterpart.displayName : ""}
                      {" "}
                      <code className="font-mono text-[12.5px]">{receipt.payload.id}</code>
                    </div>
                    <Link href={"/r/" + receipt.payload.id} className="font-semibold text-[#1D4ED8] hover:text-[#1D4ED8]">Open dossier</Link>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}

export default function VerifyPage() {
  return (
    <div className="relative min-h-screen flex flex-col">
      <StudioBackdrop />
      <Navbar mode="preview" />
      <Suspense fallback={<div className="relative z-10 flex-1" />}>
        <VerifyDesk />
      </Suspense>
      <Footer />
    </div>
  );
}
