import { NextRequest, NextResponse } from "next/server";
import { proxyToBackend } from "../../../../../lib/backendProxy";
import { detectClips } from "../../../../../lib/projectStore";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const cloned = req.clone();
  const proxied = await proxyToBackend(req, undefined, 60000);
  if (proxied) return proxied;

  // Cloud Fallback
  const { id } = await params;
  const body = await cloned.json().catch(() => ({}));
  const mode = body.mode || body.generation_mode || "viral_hook";

  const clips = detectClips(id, mode, {
    min_duration: body.min_duration,
    max_duration: body.max_duration,
    max_clips: body.max_clips,
    chunk_duration: body.chunk_duration,
  });
  return NextResponse.json({
    message: `Detected ${clips.length} clips using ${mode} mode`,
    clips,
  });
}
