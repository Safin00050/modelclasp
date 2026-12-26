"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut } from "lucide-react";
import { ModelclaspLogo } from "./ModelclaspLogo";

interface StoredSession {
  provider: string;
  label: string;
}

export function Navbar({ mode: initialMode = "preview" }: { mode?: "live" | "preview" }) {
  const pathname = usePathname();
  const [session, setSession] = useState<StoredSession | null>(null);
  const [mode, setMode] = useState<"live" | "preview">(initialMode);

  useEffect(() => {
    let active = true;
    fetch("/api/health", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: { mode?: string }) => {
        if (active) setMode(data?.mode === "live" ? "live" : "preview");
      })
      .catch(() => {
        // keep the initial mode when the health check is unavailable
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("modelclaspSession");
      if (raw) {
        const parsed = JSON.parse(raw) as StoredSession;
        if (parsed?.label) setSession(parsed);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleSignOut = () => {
    try {
      localStorage.removeItem("modelclaspSession");
    } catch {
      // ignore
    }
    setSession(null);
  };

  const navLinks = [
    { href: "/#workbench", label: "Workbench", active: pathname === "/" },
    { href: "/verify", label: "Verify Dossier", active: pathname.startsWith("/verify") },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#181A20]/15 bg-[#F7F6F3]/90 backdrop-blur-md">
      <div className="w-full px-4 sm:px-8 lg:px-12 h-[72px] flex items-center justify-between gap-3">
        <Link href="/" className="hover:opacity-90 transition-opacity shrink-0" aria-label="Modelclasp home">
          <span className="sm:hidden"><ModelclaspLogo size={34} /></span>
          <span className="hidden sm:inline-flex"><ModelclaspLogo size={40} showWordmark /></span>
        </Link>

        <div className="flex items-center gap-3 sm:gap-6">
          <nav className="hidden md:flex items-center gap-6 text-[15px] font-medium">
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={"relative py-1 transition-colors " + (item.active ? "text-[#1D4ED8]" : "text-[#181A20] hover:text-[#1D4ED8]")}
              >
                {item.label}
              </Link>
            ))}
            {session ? (
              <span className="inline-flex items-center gap-2 text-[#181A20]">
                <span className="max-w-[120px] truncate">{session.label}</span>
                <button type="button" onClick={handleSignOut} title="Sign Out" className="text-[#78716C] hover:text-[#1D4ED8] cursor-pointer">
                  <LogOut className="w-4 h-4" />
                </button>
              </span>
            ) : (
              <Link href="/login" className={"transition-colors " + (pathname === "/login" ? "text-[#1D4ED8]" : "text-[#181A20] hover:text-[#1D4ED8]")}>
                Sign In
              </Link>
            )}
          </nav>

          <div className="preview-pill inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full border border-[#181A20]/20 bg-[#FCFCFB] text-xs font-semibold text-[#181A20]">
            <img src="/brand/primus-logo.svg" alt="Primus Labs" width={64} height={16} className="h-4 w-auto" />
            <span className="h-3.5 w-px bg-[#181A20]/20" />
            <span className="preview-dot inline-block h-1.5 w-1.5 rounded-full bg-[#1D4ED8]" />
            <span>{mode === "live" ? "Live on Primus" : "Preview Mode"}</span>
          </div>
        </div>
      </div>

      <div className="md:hidden border-t border-[#181A20]/10 px-4 py-2 flex items-center justify-center gap-6 text-sm font-medium">
        {navLinks.map((item) => (
          <Link key={item.href} href={item.href} className={item.active ? "text-[#1D4ED8]" : "text-[#181A20]"}>
            {item.label}
          </Link>
        ))}
        {session ? (
          <button type="button" onClick={handleSignOut} className="text-[#181A20]">Sign Out</button>
        ) : (
          <Link href="/login" className={pathname === "/login" ? "text-[#1D4ED8]" : "text-[#181A20]"}>Sign In</Link>
        )}
      </div>
    </header>
  );
}
