import { NextResponse } from "next/server";
import { attestModel } from "@/lib/provenance";
import { sealDossier } from "@/lib/manifest";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      modelId?: string;
      counterpartId?: string;
      kind?: string;
      context?: string;
      minDownloads?: number;
    };
    const modelId = String(body.modelId || "").trim();
    if (!modelId) {
      return NextResponse.json({ ok: false, error: "Enter a Hugging Face model ID before sealing a dossier." }, { status: 400 });
    }
    if (body.kind === "mbom" || body.kind === "comparison") {
      const receipt = await sealDossier({ kind: body.kind, modelId, counterpartId: body.counterpartId });
      return NextResponse.json({ ok: true, receipt });
    }
    const receipt = await attestModel({ modelId, context: body.context, minDownloads: body.minDownloads });
    return NextResponse.json({ ok: true, receipt });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not seal a provenance dossier.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
