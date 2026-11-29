import { NextRequest, NextResponse } from "next/server";
import { proxyToBackend } from "../../../../../lib/backendProxy";
import { translateTranscript } from "../../../../../lib/projectStore";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const cloned = req.clone();
  const proxied = await proxyToBackend(req, undefined, 30000);
  if (proxied) return proxied;

  // Cloud Fallback: Real multi-language translation for all dropdown languages
  const { id } = await params;
  const body = await cloned.json().catch(() => ({}));
  const targetLang = body.target_language || "es";
  const res = await translateTranscript(id, targetLang);
  return NextResponse.json(res);
}
