import { NextRequest, NextResponse } from "next/server";
import { proxyToBackend } from "../../../../lib/backendProxy";
import {
  extractYouTubeId,
  getTranscript,
  saveProject,
  saveTranscript,
} from "../../../../lib/projectStore";
import { fetchYouTubeMetadataAndTranscript } from "../../../../lib/youtubeTranscript";

export async function POST(req: NextRequest) {
  try {
    const cloned = req.clone();
    // 1. Try local FastAPI backend with 5-minute timeout for yt-dlp downloads
    const proxied = await proxyToBackend(req, "/api/projects/import-url", 300000);
    if (proxied) return proxied;

    // 2. Cloud Fallback: Fetch real YouTube video title, duration, and spoken transcript
    const body = await cloned.json();
    const { url, title, description, language } = body;

    if (!url || typeof url !== "string") {
      return NextResponse.json(
        { detail: "Please provide a valid video or YouTube URL" },
        { status: 400 }
      );
    }

    const cleanUrl = url.trim();
    const ytId = extractYouTubeId(cleanUrl);
    const projId = `proj-${Date.now()}`;

    let resolvedTitle = title?.trim() || (ytId ? `YouTube Video (${ytId})` : "Imported Video");
    let resolvedDuration = 300;
    let ytData: Awaited<ReturnType<typeof fetchYouTubeMetadataAndTranscript>> = {};

    if (ytId) {
      ytData = await fetchYouTubeMetadataAndTranscript(ytId, language || undefined);
      if (!title?.trim() && ytData.title) {
        resolvedTitle = ytData.title;
      }
      if (ytData.duration_seconds) {
        resolvedDuration = ytData.duration_seconds;
      }
    }

    let userId: string | undefined;
    const authHeader = req.headers.get("authorization");
    if (authHeader?.startsWith("Bearer ")) {
      try {
        const token = authHeader.substring(7);
        const parts = token.split(".");
        if (parts.length >= 2) {
          const payloadStr = Buffer.from(parts[parts.length === 3 ? 1 : 0], "base64url").toString("utf-8");
          const payload = JSON.parse(payloadStr);
          userId = payload.sub || payload.id;
        }
      } catch {}
    }

    const projectData = {
      id: projId,
      user_id: userId,
      title: resolvedTitle,
      description: description || `Imported from ${cleanUrl}`,
      source_type: ytId ? "youtube" : "url",
      source_url: cleanUrl,
      youtube_id: ytId || undefined,
      duration_seconds: resolvedDuration,
      status: "transcribed",
      file_path: "",
      resolution_width: 1920,
      resolution_height: 1080,
      fps: 30,
      clips_count: 0,
      created_at: new Date().toISOString(),
    };

    saveProject(projectData, userId);

    if (ytData.segments && ytData.segments.length > 0) {
      saveTranscript(projId, ytData.segments, ytData.language || "en");
    } else {
      getTranscript(projId);
    }

    return NextResponse.json(projectData, { status: 201 });
  } catch (err: any) {
    return NextResponse.json(
      { detail: err.message || "Failed to import video URL" },
      { status: 500 }
    );
  }
}
