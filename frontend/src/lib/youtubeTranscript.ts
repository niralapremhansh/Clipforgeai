import type { TranscriptSegment, WordToken } from "./projectStore";

export interface YouTubeMetadataAndTranscript {
  title?: string;
  duration_seconds?: number;
  language?: string;
  segments?: TranscriptSegment[];
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/\s+/g, " ")
    .trim();
}

function parseTimedTextXml(xml: string): TranscriptSegment[] {
  const segments: TranscriptSegment[] = [];
  // Match <p t="1200" d="2160">...</p> or <text start="1.2" dur="2.1">...</text>
  const pRegex = /<p\b([^>]*)>([\s\S]*?)<\/p>/g;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = pRegex.exec(xml)) !== null) {
    const attrs = match[1];
    const inner = match[2];
    const tMatch = attrs.match(/\bt="(\d+(?:\.\d+)?)"/);
    const dMatch = attrs.match(/\bd="(\d+(?:\.\d+)?)"/);
    if (!tMatch) continue;

    const startSec = Math.round((Number(tMatch[1]) / 1000) * 100) / 100;
    const durSec = dMatch ? Number(dMatch[1]) / 1000 : 3.0;
    const endSec = Math.round((startSec + Math.max(0.4, durSec)) * 100) / 100;

    // Parse <s t="offsetMs">word</s> tags if present for exact word-level sync
    const sTags = [...inner.matchAll(/<s\b([^>]*)>([\s\S]*?)<\/s>/g)];
    let text = "";
    let words: WordToken[] = [];

    if (sTags.length > 0) {
      const parsedWords: { word: string; start: number }[] = [];
      for (const st of sTags) {
        const wText = decodeHtmlEntities(st[2]);
        if (!wText) continue;
        const offsetMatch = st[1].match(/\bt="(\d+(?:\.\d+)?)"/);
        const wStart = startSec + (offsetMatch ? Number(offsetMatch[1]) / 1000 : 0);
        for (const subW of wText.split(/\s+/).filter(Boolean)) {
          parsedWords.push({ word: subW, start: Math.round(wStart * 100) / 100 });
        }
      }
      text = parsedWords.map((pw) => pw.word).join(" ");
      words = parsedWords.map((pw, wi) => {
        const nextStart = wi + 1 < parsedWords.length ? parsedWords[wi + 1].start : endSec;
        const wEnd = Math.max(pw.start + 0.08, Math.min(endSec, nextStart));
        return {
          word: pw.word,
          start: pw.start,
          end: Math.round(wEnd * 100) / 100,
          confidence: 0.97,
        };
      });
    } else {
      const rawText = inner.replace(/<[^>]+>/g, " ");
      text = decodeHtmlEntities(rawText);
      const wordList = text.split(/\s+/).filter(Boolean);
      const wordDur = wordList.length > 0 ? (endSec - startSec) / wordList.length : 0.5;
      words = wordList.map((w, wi) => ({
        word: w,
        start: Math.round((startSec + wi * wordDur) * 100) / 100,
        end: Math.round((startSec + (wi + 1) * wordDur) * 100) / 100,
        confidence: 0.96,
      }));
    }

    if (!text) continue;

    idx++;
    segments.push({
      id: `seg-${idx}`,
      start_time: startSec,
      end_time: endSec,
      start: startSec,
      end: endSec,
      text,
      words,
    });
  }

  // Clamp overlapping segment end times to the next segment's start_time for crisp sync
  for (let i = 0; i < segments.length - 1; i++) {
    if (segments[i].end_time > segments[i + 1].start_time) {
      const clamped = Math.max(segments[i].start_time + 0.3, segments[i + 1].start_time);
      segments[i].end_time = Math.round(clamped * 100) / 100;
      segments[i].end = segments[i].end_time;
    }
  }

  // Fallback for older <text start="..." dur="..."> format
  if (segments.length === 0) {
    const textRegex = /<text\b([^>]*)>([\s\S]*?)<\/text>/g;
    while ((match = textRegex.exec(xml)) !== null) {
      const attrs = match[1];
      const inner = match[2];
      const sMatch = attrs.match(/\bstart="(\d+(?:\.\d+)?)"/);
      const dMatch = attrs.match(/\bdur="(\d+(?:\.\d+)?)"/);
      if (!sMatch) continue;

      const startSec = Math.round(Number(sMatch[1]) * 100) / 100;
      const durSec = dMatch ? Number(dMatch[1]) : 3.0;
      const endSec = Math.round((startSec + Math.max(0.4, durSec)) * 100) / 100;
      const text = decodeHtmlEntities(inner.replace(/<[^>]+>/g, " "));
      if (!text) continue;

      const wordList = text.split(/\s+/).filter(Boolean);
      const wordDur = wordList.length > 0 ? (endSec - startSec) / wordList.length : 0.5;
      const words: WordToken[] = wordList.map((w, wi) => ({
        word: w,
        start: Math.round((startSec + wi * wordDur) * 100) / 100,
        end: Math.round((startSec + (wi + 1) * wordDur) * 100) / 100,
        confidence: 0.96,
      }));

      idx++;
      segments.push({
        id: `seg-${idx}`,
        start_time: startSec,
        end_time: endSec,
        start: startSec,
        end: endSec,
        text,
        words,
      });
    }
  }

  return segments;
}

/**
 * Fetches real YouTube video title, duration, and actual spoken captions
 * via YouTube's Innertube ANDROID player endpoint (no yt-dlp or Python needed).
 */
export async function fetchYouTubeMetadataAndTranscript(
  videoId: string,
  preferredLang?: string
): Promise<YouTubeMetadataAndTranscript> {
  const result: YouTubeMetadataAndTranscript = {};
  try {
    const pageRes = await fetch(`https://www.youtube.com/watch?v=${videoId}&hl=en`, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
      },
      signal: AbortSignal.timeout(10000),
    });
    const html = await pageRes.text();
    const keyMatch = html.match(/"INNERTUBE_API_KEY":"([^"]+)"/);
    const apiKey = keyMatch ? keyMatch[1] : "";
    if (!apiKey) return result;

    const playerRes = await fetch(`https://www.youtube.com/youtubei/v1/player?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        context: { client: { clientName: "ANDROID", clientVersion: "20.10.38" } },
        videoId,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!playerRes.ok) return result;

    const data = await playerRes.json();
    const vd = data?.videoDetails;
    if (vd?.title) result.title = String(vd.title);
    if (vd?.lengthSeconds) {
      const len = Number(vd.lengthSeconds);
      if (Number.isFinite(len) && len > 0) result.duration_seconds = len;
    }

    const tracks: any[] = data?.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
    if (tracks.length > 0) {
      // Prefer manual track or matching language, else hi/en, else first available
      let chosen = tracks[0];
      if (preferredLang && preferredLang !== "auto") {
        const langMatch = tracks.find((t) =>
          String(t.languageCode || "").toLowerCase().startsWith(preferredLang.toLowerCase())
        );
        if (langMatch) chosen = langMatch;
      } else {
        const manual = tracks.find((t) => t.kind !== "asr");
        if (manual) chosen = manual;
      }

      if (chosen?.baseUrl) {
        const capRes = await fetch(chosen.baseUrl, { signal: AbortSignal.timeout(10000) });
        const xml = await capRes.text();
        if (xml && xml.includes("<")) {
          const parsed = parseTimedTextXml(xml);
          if (parsed.length > 0) {
            result.segments = parsed;
            result.language = chosen.languageCode || "en";
          }
        }
      }
    }
  } catch {
    // Graceful fallback if YouTube is unreachable
  }
  return result;
}

const QUALITY_TARGET_HEIGHT: Record<string, number> = {
  "4k": 2160,
  "2160p": 2160,
  "2k": 1440,
  "1440p": 1440,
  "1080p": 1080,
  "720p": 720,
  "480p": 480,
  "360p": 360,
};

/**
 * Resolves a direct YouTube MP4 stream URL matching the requested quality (4k, 2k, 1080p, 720p, 480p, 360p).
 */
export interface YouTubeMp4Candidate {
  url: string;
  audioUrl?: string;
  qualityLabel: string;
  height: number;
  userAgent: string;
  isMuxed: boolean;
}

/**
 * Resolves candidate direct YouTube MP4 stream URLs + matching AAC audio URLs
 * across ANDROID and IOS clients for exact quality (4k, 2k, 1080p, 720p, 480p, 360p).
 */
export async function fetchYouTubeMp4Candidates(
  videoId: string,
  quality: string = "1080p"
): Promise<YouTubeMp4Candidate[]> {
  const candidates: YouTubeMp4Candidate[] = [];
  try {
    const pageRes = await fetch(`https://www.youtube.com/watch?v=${videoId}&hl=en`, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" },
      signal: AbortSignal.timeout(10000),
    });
    const html = await pageRes.text();
    const apiKey = html.match(/"INNERTUBE_API_KEY":"([^"]+)"/)?.[1] || "";
    if (!apiKey) return candidates;

    const clients = [
      {
        clientName: "ANDROID",
        clientVersion: "20.10.38",
        userAgent: "com.google.android.youtube/20.10.38 (Linux; U; Android 11) gzip",
      },
      {
        clientName: "IOS",
        clientVersion: "20.10.4",
        userAgent: "com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 17_5_1 like Mac OS X)",
      },
    ];

    const targetHeight = QUALITY_TARGET_HEIGHT[quality.toLowerCase()] || 1080;

    for (const c of clients) {
      try {
        const playerRes = await fetch(`https://www.youtube.com/youtubei/v1/player?key=${apiKey}`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "User-Agent": c.userAgent },
          body: JSON.stringify({
            context: { client: { clientName: c.clientName, clientVersion: c.clientVersion } },
            videoId,
          }),
          signal: AbortSignal.timeout(10000),
        });
        if (!playerRes.ok) continue;

        const data = await playerRes.json();
        const muxedFormats: any[] = (data?.streamingData?.formats || []).filter(
          (f: any) => f.url && String(f.mimeType || "").includes("mp4")
        );
        const adaptiveVideo: any[] = (data?.streamingData?.adaptiveFormats || []).filter(
          (f: any) => f.url && String(f.mimeType || "").includes("video/mp4")
        );
        const adaptiveAudio: any[] = (data?.streamingData?.adaptiveFormats || [])
          .filter((f: any) => f.url && String(f.mimeType || "").includes("audio/mp4"))
          .sort((a: any, b: any) => (b.bitrate || 0) - (a.bitrate || 0));

        const bestAudioUrl: string | undefined = adaptiveAudio[0]?.url;

        // Sort adaptive video by height DESC, preferring avc1 (H.264) over av01 at same height
        const sortedAdaptive = [...adaptiveVideo].sort((a, b) => {
          const hDiff = (b.height || 0) - (a.height || 0);
          if (hDiff !== 0) return hDiff;
          const aAvc = String(a.mimeType || "").includes("avc1") ? 1 : 0;
          const bAvc = String(b.mimeType || "").includes("avc1") ? 1 : 0;
          return bAvc - aAvc;
        });

        const chosenAdaptive =
          sortedAdaptive.find((f) => (f.height || 0) <= targetHeight) ||
          sortedAdaptive[sortedAdaptive.length - 1];

        if (chosenAdaptive?.url && targetHeight > 360) {
          candidates.push({
            url: chosenAdaptive.url,
            audioUrl: bestAudioUrl,
            qualityLabel: chosenAdaptive.qualityLabel || `${chosenAdaptive.height || targetHeight}p`,
            height: chosenAdaptive.height || targetHeight,
            userAgent: c.userAgent,
            isMuxed: false,
          });
        }

        const muxedBest = [...muxedFormats].sort((a, b) => (b.height || 0) - (a.height || 0))[0];
        if (muxedBest?.url) {
          candidates.push({
            url: muxedBest.url,
            qualityLabel: muxedBest.qualityLabel || "360p",
            height: muxedBest.height || 360,
            userAgent: c.userAgent,
            isMuxed: true,
          });
        }
      } catch {
        continue;
      }
    }
  } catch {
    // ignore
  }
  return candidates;
}

export async function fetchYouTubeMp4Stream(
  videoId: string,
  quality: string = "1080p"
): Promise<YouTubeMp4Candidate | null> {
  const list = await fetchYouTubeMp4Candidates(videoId, quality);
  return list[0] || null;
}
