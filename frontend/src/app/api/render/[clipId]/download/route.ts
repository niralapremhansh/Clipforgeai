import { NextRequest, NextResponse } from "next/server";
import { execFile } from "child_process";
import { promisify } from "util";
import fs from "fs";
import os from "os";
import path from "path";
import { proxyToBackend } from "../../../../../lib/backendProxy";
import { extractYouTubeId, getClipById, getProject } from "../../../../../lib/projectStore";
import { fetchYouTubeMp4Candidates } from "../../../../../lib/youtubeTranscript";

const execFileAsync = promisify(execFile);

async function resolveFfmpegPath(): Promise<string> {
  const localBin = path.join(
    process.cwd(),
    "node_modules",
    "ffmpeg-static",
    process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg"
  );
  if (fs.existsSync(localBin)) {
    return localBin;
  }
  try {
    const mod = await import("ffmpeg-static");
    const bin = (mod as any).default || mod;
    if (typeof bin === "string" && fs.existsSync(bin)) {
      return bin;
    }
  } catch {}
  return "ffmpeg";
}

const TARGET_HEIGHT_MAP: Record<string, number> = {
  "4k": 2160,
  "2160p": 2160,
  "2k": 1440,
  "1440p": 1440,
  "1080p": 1080,
  "720p": 720,
  "480p": 480,
  "360p": 360,
};

async function fetchToTempFile(
  url: string,
  userAgent: string,
  destPath: string,
  maxBytes: number = 60 * 1024 * 1024,
  timeoutMs: number = 60000
): Promise<boolean> {
  const ac = new AbortController();
  const dlTimer = setTimeout(() => ac.abort(), timeoutMs);
  const ws = fs.createWriteStream(destPath);
  let total = 0;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": userAgent, Range: "bytes=0-" },
      signal: ac.signal,
    });
    if (!res.ok && res.status !== 206) {
      ws.close();
      return false;
    }
    if (!res.body) {
      ws.close();
      return false;
    }

    const reader = res.body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        ws.write(value);
        total += value.byteLength;
        if (total >= maxBytes) {
          await reader.cancel().catch(() => {});
          break;
        }
      }
    }
    await new Promise<void>((resolve) => ws.end(() => resolve()));
    clearTimeout(dlTimer);
    return total >= 1024;
  } catch {
    clearTimeout(dlTimer);
    try {
      await new Promise<void>((resolve) => ws.end(() => resolve()));
    } catch {}
    return total >= 512 * 1024;
  }
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ clipId: string }> }
) {
  // 1. Proxy to local FastAPI backend with 10-minute timeout for rendered MP4 download
  const proxied = await proxyToBackend(req, undefined, 600000);
  if (proxied) return proxied;

  // 2. Cloud Fallback: Download streams via Node.js fetch -> trim EXACT clip, enhance & upscale via ffmpeg
  const { clipId } = await params;
  const quality = (req.nextUrl.searchParams.get("quality") || "1080p").toLowerCase();
  const enhanceParam = req.nextUrl.searchParams.get("enhance");
  const enhance = enhanceParam === "1" || enhanceParam === "true";
  const explicitStartRaw = req.nextUrl.searchParams.get("start");
  const explicitEndRaw = req.nextUrl.searchParams.get("end");
  const explicitYtId = req.nextUrl.searchParams.get("ytId");

  const clip = getClipById(clipId);
  const proj = clip ? getProject(clip.project_id) : undefined;
  const ytId =
    explicitYtId ||
    clip?.youtube_id ||
    proj?.youtube_id ||
    (proj?.source_url ? extractYouTubeId(proj.source_url) : null);

  if (ytId) {
    const parsedStart = explicitStartRaw !== null ? Number(explicitStartRaw) : NaN;
    const parsedEnd = explicitEndRaw !== null ? Number(explicitEndRaw) : NaN;
    const startTime = !Number.isNaN(parsedStart)
      ? Math.max(0, parsedStart)
      : Math.max(0, Number(clip?.start_time ?? 0));
    const endTime =
      !Number.isNaN(parsedEnd) && parsedEnd > startTime
        ? parsedEnd
        : Number(clip?.end_time ?? (proj?.duration_seconds || 30));
    const clipDuration = Math.max(1, endTime - startTime);
    const targetHeight = TARGET_HEIGHT_MAP[quality] || 1080;
    const targetLabel = `${targetHeight}p`;
    const safeTitle =
      (clip?.title || proj?.title || "clip")
        .replace(/[^\w\s-]/g, "")
        .trim()
        .replace(/\s+/g, "_") || "clip";

    // Estimate realistic byte budget by target quality so endTime is included without exhausting /tmp RAM
    const mbPerSec =
      targetHeight >= 2160 ? 1.8 :
      targetHeight >= 1440 ? 1.0 :
      targetHeight >= 1080 ? 0.55 :
      targetHeight >= 720 ? 0.3 : 0.18;
    const capMb =
      targetHeight >= 2160 ? 95 :
      targetHeight >= 1440 ? 75 :
      targetHeight >= 1080 ? 55 : 40;
    const vidMaxBytes = Math.min(
      capMb * 1024 * 1024,
      Math.max(25 * 1024 * 1024, Math.ceil((10 + endTime * mbPerSec) * 1024 * 1024))
    );
    const vidTimeoutMs = Math.min(60000, Math.max(35000, Math.ceil(endTime * 800)));

    const candidates = await fetchYouTubeMp4Candidates(ytId, quality);
    const ffmpegBin = await resolveFfmpegPath();
    try {
      if (ffmpegBin !== "ffmpeg") fs.chmodSync(ffmpegBin, 0o755);
    } catch {}

    let lastFfmpegErr = "";
    for (const stream of candidates) {
      const stamp = `${clipId}_${Date.now()}`;
      const tmpVid = path.join(os.tmpdir(), `cf_v_${stamp}.mp4`);
      const tmpAud = path.join(os.tmpdir(), `cf_a_${stamp}.m4a`);
      const tmpOut = path.join(os.tmpdir(), `cf_out_${stamp}.mp4`);
      try {
        const gotVid = await fetchToTempFile(
          stream.url,
          stream.userAgent,
          tmpVid,
          vidMaxBytes,
          vidTimeoutMs
        );
        if (!gotVid) continue;

        let gotAud = false;
        if (stream.audioUrl && !stream.isMuxed) {
          gotAud = await fetchToTempFile(
            stream.audioUrl,
            stream.userAgent,
            tmpAud,
            Math.min(80 * 1024 * 1024, Math.max(25 * 1024 * 1024, Math.ceil(endTime * 400 * 1024))),
            vidTimeoutMs
          );
        }

        const needsScale = stream.height !== targetHeight;
        // On cloud containers with tight RAM, use zero-copy trim for >=1080p native streams to avoid libx264 OOM/502
        const canStreamCopy = !needsScale && (!enhance || targetHeight >= 1080);

        const args: string[] = [
          "-y",
          "-loglevel", "warning",
          "-ss", String(startTime),
          "-i", tmpVid,
        ];

        if (gotAud) {
          args.push(
            "-ss", String(startTime),
            "-i", tmpAud,
            "-map", "0:v:0",
            "-map", "1:a:0"
          );
        }

        args.push("-t", String(clipDuration));

        if (canStreamCopy) {
          args.push(
            "-c:v", "copy",
            "-c:a", "copy",
            "-movflags", "+faststart",
            tmpOut
          );
        } else {
          const vfParts: string[] = [];
          if (needsScale) {
            vfParts.push(`scale=-2:${targetHeight}:flags=lanczos`);
          }
          if (enhance) {
            if (targetHeight <= 720) {
              vfParts.push("unsharp=3:3:0.7:3:3:0.15");
            }
            vfParts.push("eq=contrast=1.06:saturation=1.10:gamma=1.02");
          }
          if (vfParts.length > 0) {
            args.push("-vf", vfParts.join(","));
          }
          args.push(
            "-threads", "1",
            "-c:v", "libx264",
            "-preset", "ultrafast",
            "-crf", enhance ? "18" : "20",
            "-x264-params", "rc-lookahead=0:ref=1:bframes=0:scenecut=0",
            "-pix_fmt", "yuv420p",
            "-c:a", "aac",
            "-b:a", "192k",
            "-movflags", "+faststart",
            tmpOut
          );
        }

        try {
          await execFileAsync(ffmpegBin, args, { timeout: 55000 });
        } catch (encodeErr) {
          if (!canStreamCopy) {
            // Fallback to low-RAM stream copy trim if re-encode hit container memory/time limit
            const copyArgs = [
              "-y", "-loglevel", "warning",
              "-ss", String(startTime), "-i", tmpVid,
              ...(gotAud ? ["-ss", String(startTime), "-i", tmpAud, "-map", "0:v:0", "-map", "1:a:0"] : []),
              "-t", String(clipDuration),
              "-c:v", "copy", "-c:a", "copy", "-movflags", "+faststart",
              tmpOut,
            ];
            await execFileAsync(ffmpegBin, copyArgs, { timeout: 30000 });
          } else {
            throw encodeErr;
          }
        }
        if (fs.existsSync(tmpOut)) {
          const stat = fs.statSync(tmpOut);
          if (stat.size > 1024) {
            // Clean up input temp files immediately; stream output file & delete on close
            for (const f of [tmpVid, tmpAud]) {
              try {
                if (fs.existsSync(f)) fs.unlinkSync(f);
              } catch {}
            }
            const nodeStream = fs.createReadStream(tmpOut);
            const webStream = new ReadableStream({
              start(controller) {
                nodeStream.on("data", (chunk) => controller.enqueue(chunk));
                nodeStream.on("end", () => {
                  controller.close();
                  try {
                    if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut);
                  } catch {}
                });
                nodeStream.on("error", (err) => {
                  controller.error(err);
                  try {
                    if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut);
                  } catch {}
                });
              },
              cancel() {
                nodeStream.destroy();
                try {
                  if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut);
                } catch {}
              },
            });
            return new NextResponse(webStream, {
              status: 200,
              headers: {
                "Content-Type": "video/mp4",
                "Content-Disposition": `attachment; filename="${safeTitle}_${targetLabel}${enhance ? "_enhanced" : ""}.mp4"`,
                "Content-Length": String(stat.size),
                "X-Video-Quality": targetLabel,
                "X-Video-Enhanced": enhance ? "true" : "false",
                "X-Clip-Trimmed": `${startTime}-${endTime}`,
                "Cache-Control": "no-store",
              },
            });
          }
        }
      } catch (e: any) {
        lastFfmpegErr = `code=${e?.code} sig=${e?.signal} err=${String(e?.stderr || "").slice(-150)}`;
        for (const f of [tmpVid, tmpAud, tmpOut]) {
          try {
            if (fs.existsSync(f)) fs.unlinkSync(f);
          } catch {}
        }
      } finally {
        for (const f of [tmpVid, tmpAud]) {
          try {
            if (fs.existsSync(f)) fs.unlinkSync(f);
          } catch {}
        }
      }
    }

    return NextResponse.json(
      {
        detail: `Clip trim/encode failed for range ${startTime}s-${endTime}s. ${lastFfmpegErr || "YouTube stream unavailable."}`,
      },
      { status: 422 }
    );
  }

  return NextResponse.json(
    {
      detail: ytId
        ? "YouTube blocked cloud server IP for this video's MP4 stream. Please open http://localhost:3000 (local app) to download & render MP4s via yt-dlp + FFmpeg."
        : "Uploaded local video MP4 rendering requires the local FFmpeg backend (http://localhost:3000).",
    },
    { status: 422 }
  );
}
