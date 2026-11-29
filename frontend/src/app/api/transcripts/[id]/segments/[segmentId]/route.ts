import { NextRequest, NextResponse } from "next/server";
import { getTranscript, transcriptsMap } from "../../../../../../lib/projectStore";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; segmentId: string }> }
) {
  const { id, segmentId } = await params;
  const authHeader = req.headers.get("Authorization") || "";
  const body = await req.json().catch(() => ({}));

  // 1. Try local FastAPI backend
  try {
    const backendRes = await fetch(`http://127.0.0.1:5000/api/transcripts/${id}/segments/${segmentId}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        ...(authHeader ? { Authorization: authHeader } : {}),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(1500),
    });
    if (backendRes.ok) {
      return NextResponse.json(await backendRes.json());
    }
  } catch {}

  // 2. Cloud Fallback
  const t = getTranscript(id);
  const seg = t.segments.find((s) => s.id === segmentId);
  if (seg && body.text) {
    seg.text = body.text;
    t.full_text = t.segments.map((s) => s.text).join(" ");
    transcriptsMap.set(id, t);
  }

  return NextResponse.json({ message: "Segment updated successfully" });
}
