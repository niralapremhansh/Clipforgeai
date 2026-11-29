import { NextRequest, NextResponse } from "next/server";
import { proxyToBackend } from "../../../../lib/backendProxy";
import { getTranscript } from "../../../../lib/projectStore";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const proxied = await proxyToBackend(req, undefined, 15000);
  if (proxied) return proxied;

  const { id } = await params;
  const rec = getTranscript(id);
  return NextResponse.json({
    transcript: {
      id: rec.id,
      project_id: rec.project_id,
      language: rec.language,
      full_text: rec.full_text,
    },
    segments: rec.segments,
  });
}
