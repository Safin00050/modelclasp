import { NextResponse } from "next/server";
import { comparePresets } from "@/lib/provenance";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const rows = await comparePresets();
    return NextResponse.json({ ok: true, rows });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Comparison failed.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
