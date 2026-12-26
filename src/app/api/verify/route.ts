import { NextResponse } from "next/server";
import { verifyReceiptBundle } from "@/lib/provenance";
import type { ModelclaspReceiptPayload } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      payload?: ModelclaspReceiptPayload;
      payloadSha256?: string;
      hmacSignature?: string;
      receiptId?: string;
      id?: string;
    };
    const result = await verifyReceiptBundle(body);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Receipt verification failed.";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
