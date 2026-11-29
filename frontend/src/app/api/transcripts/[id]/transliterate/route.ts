import { NextRequest, NextResponse } from "next/server";
import { proxyToBackend } from "../../../../../lib/backendProxy";
import { toggleTranscriptScript } from "../../../../../lib/projectStore";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const cloned = req.clone();
  const proxied = await proxyToBackend(req, undefined, 30000);
  if (proxied) return proxied;

  // Cloud Fallback
  const { id } = await params;
  const body = await cloned.json().catch(() => ({}));
  const targetScript = body.target_script as "devanagari" | "hinglish" | undefined;
  const res = toggleTranscriptScript(id, targetScript);
  return NextResponse.json(res);
}
