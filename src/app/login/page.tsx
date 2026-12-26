"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ExternalLink, ShieldCheck } from "lucide-react";
import { ModelclaspLogo } from "@/components/ModelclaspLogo";
import { StudioBackdrop } from "@/components/StudioBackdrop";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

interface WalletOption {
  id: string;
  name: string;
  logo: string;
  downloadUrl: string;
  detect: () => boolean;
}

const WALLETS: WalletOption[] = [
  {
    id: "metamask",
    name: "MetaMask",
    logo: "/wallets/metamask.svg",
    downloadUrl: "https://metamask.io/download/",
    detect: () => Boolean((window as unknown as { ethereum?: { isMetaMask?: boolean } }).ethereum?.isMetaMask),
  },
  {
    id: "rabby",
    name: "Rabby Wallet",
    logo: "/wallets/rabby.svg",
    downloadUrl: "https://rabby.io/",
    detect: () => Boolean((window as unknown as { ethereum?: { isRabby?: boolean } }).ethereum?.isRabby),
  },
  {
    id: "coinbase",
    name: "Coinbase Wallet",
    logo: "/wallets/coinbase.png",
    downloadUrl: "https://www.coinbase.com/wallet/downloads",
    detect: () => Boolean((window as unknown as { ethereum?: { isCoinbaseWallet?: boolean } }).ethereum?.isCoinbaseWallet),
  },
  {
    id: "bitget",
    name: "Bitget Wallet",
    logo: "/wallets/bitget.png",
    downloadUrl: "https://web3.bitget.com/en/wallet-download",
    detect: () => Boolean((window as unknown as { bitkeep?: unknown }).bitkeep),
  },
  {
    id: "trust",
    name: "Trust Wallet",
    logo: "/wallets/trust.png",
    downloadUrl: "https://trustwallet.com/download",
    detect: () => Boolean((window as unknown as { ethereum?: { isTrust?: boolean } }).ethereum?.isTrust),
  },
];

const SOCIALS = [
  { id: "discord", name: "Discord", logo: "/social/discord.svg", placeholder: "Enter Discord username" },
  { id: "gmail", name: "Gmail", logo: "/social/gmail.svg", placeholder: "Enter Gmail address" },
  { id: "x", name: "X", logo: "/social/x.svg", placeholder: "Enter X handle" },
];

export default function LoginPage() {
  const router = useRouter();
  const [selectedSocial, setSelectedSocial] = useState(SOCIALS[0]);
  const [handleInput, setHandleInput] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const saveSession = (provider: string, label: string) => {
    try {
      localStorage.setItem("modelclaspSession", JSON.stringify({ provider, label }));
    } catch {
      // ignore storage errors
    }
    setStatusMessage("Signed in as " + label + " via " + provider + ". Redirecting to the workbench.");
    setTimeout(() => router.push("/"), 700);
  };

  const handleWalletConnect = async (wallet: WalletOption) => {
    const eth = (window as unknown as { ethereum?: { request: (args: { method: string }) => Promise<string[]> } }).ethereum;
    if (wallet.detect() && eth && typeof eth.request === "function") {
      try {
        const accounts = await eth.request({ method: "eth_requestAccounts" });
        if (accounts?.[0]) {
          const shortAddr = accounts[0].slice(0, 6) + "..." + accounts[0].slice(-4);
          saveSession(wallet.name, shortAddr);
          return;
        }
      } catch {
        setStatusMessage("Wallet connection request was canceled in " + wallet.name + ".");
        return;
      }
    }
    setStatusMessage(wallet.name + " was not detected in this browser. Use the install link to add it, or sign in with a social handle below.");
  };

  const handleSocialSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const cleaned = handleInput.trim();
    if (!cleaned) {
      setStatusMessage("Please enter your handle or email before continuing.");
      return;
    }
    saveSession(selectedSocial.name, cleaned);
  };

  return (
    <div className="relative min-h-screen flex flex-col">
      <StudioBackdrop />
      <Navbar mode="preview" />
      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-10 pb-8">
        <div className="grid lg:grid-cols-[0.85fr_1.15fr] rounded-2xl overflow-hidden border border-[#E4E4E0] shadow-[0_30px_60px_-40px_rgba(28,21,36,0.5)]">
          <aside className="bg-[#181A20] text-[#FCFCFB] p-7 sm:p-10 flex flex-col justify-between gap-10">
            <div>
              <ModelclaspLogo size={52} />
              <div className="rule-label text-[#93C5FD] mt-8">Member Access</div>
              <h1 className="font-display text-[36px] sm:text-[44px] leading-[1.04] font-medium mt-2">Sign in to Modelclasp</h1>
              <p className="mt-4 text-[15.5px] leading-7 text-[#B8BCC6]">
                Connect a wallet or enter a social identity to label the dossiers you seal in this browser.
              </p>
            </div>
            <ul className="space-y-3 text-[14.5px] text-[#B8BCC6]">
              <li className="flex gap-3"><span className="font-display italic text-[#93C5FD]">01</span><span>Inspect any public Hugging Face model.</span></li>
              <li className="flex gap-3"><span className="font-display italic text-[#93C5FD]">02</span><span>Seal MBOM and comparison dossiers.</span></li>
              <li className="flex gap-3"><span className="font-display italic text-[#93C5FD]">03</span><span>Share badges and verification links.</span></li>
            </ul>
          </aside>

          <div className="bg-[#FCFCFB] p-6 sm:p-10">
            {statusMessage && (
              <div className="mb-5 rounded-lg border border-[#15803D]/40 bg-[#15803D]/8 px-4 py-3 text-sm text-[#15803D] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{statusMessage}</span>
              </div>
            )}

            <div className="mb-7">
              <h2 className="rule-label text-[#78716C] mb-3">Browser Wallets</h2>
              <div className="divide-y divide-[#E4E4E0] border-y border-[#E4E4E0]">
                {WALLETS.map((wallet) => (
                  <div key={wallet.id} className="py-3 flex items-center justify-between gap-3">
                    <button type="button" onClick={() => handleWalletConnect(wallet)} className="flex items-center gap-3 text-left flex-1 cursor-pointer group">
                      <img src={wallet.logo} alt={wallet.name} width={30} height={30} className="w-[30px] h-[30px] rounded-md object-contain bg-[#F7F6F3] border border-[#E4E4E0] p-1" />
                      <div>
                        <div className="font-semibold text-[15px] text-[#181A20] group-hover:text-[#1D4ED8] transition-colors">{wallet.name}</div>
                        <div className="text-xs text-[#78716C]">Connect browser wallet</div>
                      </div>
                    </button>
                    <a
                      href={wallet.downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#52525B] hover:text-[#1D4ED8] transition-colors px-2.5 py-1.5 rounded-md border border-[#E4E4E0]"
                    >
                      <span>Install</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h2 className="rule-label text-[#78716C] mb-3">Social Identity</h2>
              <div className="grid grid-cols-3 gap-2.5 mb-4">
                {SOCIALS.map((social) => {
                  const active = selectedSocial.id === social.id;
                  return (
                    <button
                      key={social.id}
                      type="button"
                      onClick={() => setSelectedSocial(social)}
                      className={`px-3 py-2.5 rounded-lg border flex items-center justify-center gap-2 text-sm font-semibold transition-all cursor-pointer ${
                        active ? "border-[#181A20] bg-[#181A20] text-[#FCFCFB]" : "border-[#E4E4E0] bg-[#F7F6F3] text-[#181A20] hover:border-[#181A20]"
                      }`}
                    >
                      <img src={social.logo} alt={social.name} width={18} height={18} className={"w-4 h-4 object-contain " + (active && social.id === "x" ? "brightness-0 invert" : "")} />
                      <span>{social.name}</span>
                    </button>
                  );
                })}
              </div>
              <form onSubmit={handleSocialSubmit} className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={handleInput}
                  onChange={(event) => setHandleInput(event.target.value)}
                  placeholder={selectedSocial.placeholder}
                  className="flex-1 rounded-lg bg-[#F7F6F3] border border-[#E4E4E0] px-4 py-3 text-sm text-[#181A20] placeholder:text-[#8A8A85] focus:outline-none focus:border-[#1D4ED8]"
                />
                <button type="submit" className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-[#FCFCFB] font-semibold text-sm transition-colors cursor-pointer shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Continue</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
