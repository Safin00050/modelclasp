import { NextResponse } from "next/server";
import { getReceipt } from "@/lib/provenance";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const id = (url.searchParams.get("id") || "").trim();
  if (!id) {
    return NextResponse.json({ ok: false, error: "Receipt ID is required." }, { status: 400 });
  }
  const receipt = await getReceipt(id);
  if (!receipt) {
    return NextResponse.json({ ok: false, error: "No stored receipt matches that ID." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, receipt });
}
