import { NextResponse } from "next/server";
import { primusCredentials } from "@/lib/secrets";

export const dynamic = "force-dynamic";

export async function GET() {
  const creds = primusCredentials();
  return NextResponse.json({
    ok: true,
    service: "Modelclasp",
    mode: creds.live ? "live" : "preview",
    live: creds.live,
    primusConfigured: creds.live,
    source: "Hugging Face Hub",
    timestamp: new Date().toISOString(),
  });
}
