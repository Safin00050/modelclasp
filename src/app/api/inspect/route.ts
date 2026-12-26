import { NextResponse } from "next/server";
import { inspectWithManifest } from "@/lib/manifest";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { modelId?: string };
    const modelId = String(body.modelId || "").trim();
    if (!modelId) {
      return NextResponse.json({ ok: false, error: "Enter a Hugging Face model ID to inspect." }, { status: 400 });
    }
    const inspected = await inspectWithManifest(modelId);
    return NextResponse.json({ ok: true, model: inspected.model, manifest: inspected.manifest });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Model inspection failed.";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
