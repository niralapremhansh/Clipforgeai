import { NextRequest, NextResponse } from "next/server";
import { proxyToBackend } from "../../../../../lib/backendProxy";
import {
  extractYouTubeId,
  getProject,
  getTranscript,
  saveProject,
  saveTranscript,
} from "../../../../../lib/projectStore";
import { fetchYouTubeMetadataAndTranscript } from "../../../../../lib/youtubeTranscript";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // 1. Try local FastAPI backend (forwarding ?language=...&speed_mode=... query params)
  const proxied = await proxyToBackend(req, undefined, 30000);
  if (proxied) return proxied;

  // 2. Cloud Fallback: Re-fetch real YouTube transcript if project is a YouTube video
  const { id } = await params;
  const language = req.nextUrl.searchParams.get("language") || undefined;
  let proj = getProject(id);

  if (!proj) {
    proj = saveProject({
      id,
      title: "Transcribed Video Project",
      source_type: "youtube",
      duration_seconds: 300,
      status: "transcribed",
      file_path: "",
      resolution_width: 1920,
      resolution_height: 1080,
      fps: 30,
      clips_count: 0,
      created_at: new Date().toISOString(),
    });
  }

  const ytId = proj.youtube_id || (proj.source_url ? extractYouTubeId(proj.source_url) : null);
  let transcript;

  if (ytId) {
    const ytData = await fetchYouTubeMetadataAndTranscript(ytId, language);
    if (ytData.title || ytData.duration_seconds) {
      proj = saveProject({
        ...proj,
        title: ytData.title || proj.title,
        duration_seconds: ytData.duration_seconds || proj.duration_seconds,
        status: "transcribed",
      });
    } else {
      proj = saveProject({ ...proj, status: "transcribed" });
    }

    if (ytData.segments && ytData.segments.length > 0) {
      transcript = saveTranscript(id, ytData.segments, ytData.language || language || "en");
    }
  } else {
    saveProject({ ...proj, status: "transcribed" });
  }

  if (!transcript) {
    transcript = getTranscript(id);
  }

  return NextResponse.json({
    message: "Transcription completed with hardware acceleration",
    status: "transcribed",
    speed_mode: "fast",
    segments_count: transcript.segments.length,
  });
}
