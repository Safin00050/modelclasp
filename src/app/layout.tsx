import type { Metadata } from "next";
import { Fraunces, IBM_Plex_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  axes: ["opsz", "SOFT"],
  style: ["normal", "italic"],
  variable: "--font-fraunces",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-space-grotesk",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-mono",
});

export const metadata: Metadata = {
  title: "Modelclasp | Cryptographic AI Model Bill of Materials",
  description:
    "Inspect the live Hugging Face repository of any AI model, read its bill of materials pinned to a commit, compare two models side by side, and seal a signed provenance dossier with Primus zkTLS.",
  icons: {
    icon: "/brand/modelclasp-mark.svg",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fraunces.variable} ${spaceGrotesk.variable} ${plexMono.variable}`}>
      <body className="font-sans antialiased bg-[#F7F6F3] text-[#181A20] min-h-screen selection:bg-[#1D4ED8]/25 selection:text-[#181A20]">
        {children}
      </body>
    </html>
  );
}
