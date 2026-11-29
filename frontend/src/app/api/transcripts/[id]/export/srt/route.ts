import { NextRequest, NextResponse } from "next/server";
import { exportSrt, getProject } from "../../../../../../lib/projectStore";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const authHeader = req.headers.get("Authorization") || "";

  // 1. Try local FastAPI backend
  try {
    const backendRes = await fetch(`http://127.0.0.1:5000/api/transcripts/${id}/export/srt`, {
      headers: authHeader ? { Authorization: authHeader } : {},
      signal: AbortSignal.timeout(1500),
    });
    if (backendRes.ok) {
      const srtText = await backendRes.text();
      return new NextResponse(srtText, {
        headers: {
          "Content-Type": "application/x-subrip; charset=utf-8",
          "Content-Disposition": backendRes.headers.get("Content-Disposition") || `attachment; filename="${id}.srt"`,
        },
      });
    }
  } catch {}

  // 2. Cloud Fallback
  const proj = getProject(id);
  const title = (proj?.title || id).replace(/[^\w\s-]/g, "").replace(/\s+/g, "_");
  const srtContent = exportSrt(id);

  return new NextResponse(srtContent, {
    headers: {
      "Content-Type": "application/x-subrip; charset=utf-8",
      "Content-Disposition": `attachment; filename="${title}.srt"`,
    },
  });
}
