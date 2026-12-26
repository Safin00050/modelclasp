import { NextResponse } from "next/server";
import { buildVerdict, inspectWithManifest } from "@/lib/manifest";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { modelA?: string; modelB?: string };
    const modelA = String(body.modelA || "").trim();
    const modelB = String(body.modelB || "").trim();
    if (!modelA || !modelB) {
      return NextResponse.json({ ok: false, error: "Enter two Hugging Face model IDs to compare." }, { status: 400 });
    }
    const [a, b] = await Promise.all([inspectWithManifest(modelA), inspectWithManifest(modelB)]);
    return NextResponse.json({
      ok: true,
      a: { model: a.model, manifest: a.manifest },
      b: { model: b.model, manifest: b.manifest },
      verdict: buildVerdict(a.model, b.model, a.manifest, b.manifest),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Comparison failed.";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
