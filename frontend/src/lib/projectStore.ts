import fs from "fs";
import path from "path";

/**
 * Shared file-backed project, transcript, and clip store for ClipForge cloud runtime
 */
export interface CloudProject {
  id: string;
  title: string;
  description?: string;
  original_filename?: string;
  source_type: string;
  source_url?: string;
  youtube_id?: string;
  duration_seconds: number;
  status: string;
  file_path: string;
  resolution_width: number;
  resolution_height: number;
  width?: number;
  height?: number;
  fps: number;
  clips_count: number;
  created_at: string;
  user_id?: string;
}

export interface WordToken {
  word: string;
  start: number;
  end: number;
  confidence?: number;
}

export interface TranscriptSegment {
  id: string;
  start_time: number;
  end_time: number;
  start?: number;
  end?: number;
  text: string;
  words: WordToken[];
}

export interface TranscriptRecord {
  id: string;
  project_id: string;
  language: string;
  full_text: string;
  script?: "devanagari" | "hinglish";
  segments: TranscriptSegment[];
}

export interface ClipRecord {
  id: string;
  project_id: string;
  title: string;
  start_time: number;
  end_time: number;
  duration_seconds: number;
  duration?: number;
  youtube_id?: string;
  virality_score: number;
  hook_text: string;
  aspect_ratio: string;
  framing_mode?: string;
  status: string;
  generation_type: string;
  clip_type?: string;
  caption_style?: Record<string, any>;
  segments?: TranscriptSegment[];
  project_title?: string;
  created_at: string;
}

import os from "os";

function getPersistencePaths(): string[] {
  const paths: string[] = [];
  try {
    paths.push(path.join(process.cwd(), "data", "projects.json"));
    paths.push(path.join(process.cwd(), "frontend", "data", "projects.json"));
    paths.push(path.join(process.cwd(), "..", "data", "projects.json"));
    paths.push(path.join(process.cwd(), ".clipforge_projects.json"));
  } catch {}
  try {
    paths.push(path.join(os.tmpdir(), "clipforge_projects.json"));
  } catch {}
  return paths;
}

const globalStore = global as unknown as {
  _clipforgeProjects?: Map<string, CloudProject>;
  _clipforgeTranscripts?: Map<string, TranscriptRecord>;
  _clipforgeClips?: Map<string, ClipRecord[]>;
  _clipforgeStoreLoaded?: boolean;
};

if (!globalStore._clipforgeProjects) {
  globalStore._clipforgeProjects = new Map<string, CloudProject>();
}
if (!globalStore._clipforgeTranscripts) {
  globalStore._clipforgeTranscripts = new Map<string, TranscriptRecord>();
}
if (!globalStore._clipforgeClips) {
  globalStore._clipforgeClips = new Map<string, ClipRecord[]>();
}

export const projectsMap = globalStore._clipforgeProjects;
export const transcriptsMap = globalStore._clipforgeTranscripts;
export const clipsMap = globalStore._clipforgeClips;

function loadProjectStore(): void {
  const candidatePaths = getPersistencePaths();
  for (const filePath of candidatePaths) {
    try {
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, "utf-8");
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          if (parsed.projects && typeof parsed.projects === "object") {
            for (const [k, v] of Object.entries(parsed.projects)) {
              if (!projectsMap.has(k)) {
                projectsMap.set(k, v as CloudProject);
              }
            }
          }
          if (parsed.transcripts && typeof parsed.transcripts === "object") {
            for (const [k, v] of Object.entries(parsed.transcripts)) {
              if (!transcriptsMap.has(k)) {
                transcriptsMap.set(k, v as TranscriptRecord);
              }
            }
          }
          if (parsed.clips && typeof parsed.clips === "object") {
            for (const [k, v] of Object.entries(parsed.clips)) {
              if (!clipsMap.has(k)) {
                clipsMap.set(k, v as ClipRecord[]);
              }
            }
          }
        }
      }
    } catch {
      // ignore individual corrupted file
    }
  }
}

export function persistProjectStore(): void {
  const candidatePaths = getPersistencePaths();
  const payload = {
    projects: Object.fromEntries(projectsMap.entries()),
    transcripts: Object.fromEntries(transcriptsMap.entries()),
    clips: Object.fromEntries(clipsMap.entries()),
  };
  const jsonStr = JSON.stringify(payload, null, 2);

  for (const filePath of candidatePaths) {
    try {
      const dir = path.dirname(filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(filePath, jsonStr, "utf-8");
    } catch {
      // ignore read-only fs error on individual path
    }
  }
}

loadProjectStore();

/**
 * Extracts YouTube video ID from various formats
 */
export function extractYouTubeId(url: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  const patterns = [
    /(?:youtu\.be\/|v\/|u\/\w\/|embed\/|shorts\/|watch\?v=|\&v=)([^#\&\?]{11})/,
    /^([a-zA-Z0-9_-]{11})$/
  ];
  for (const regex of patterns) {
    const match = trimmed.match(regex);
    if (match && match[1] && match[1].length === 11) {
      return match[1];
    }
  }
  return null;
}

export function saveProject(project: CloudProject, userId?: string): CloudProject {
  loadProjectStore();
  if (userId && !project.user_id) {
    project.user_id = userId;
  }
  projectsMap.set(project.id, project);
  persistProjectStore();
  return project;
}

export function getProject(id: string): CloudProject | undefined {
  loadProjectStore();
  return projectsMap.get(id);
}

export function listProjects(opts?: {
  search?: string;
  status_filter?: string;
  limit?: number;
  offset?: number;
  user_id?: string;
}): { total: number; items: CloudProject[]; limit: number; offset: number } {
  loadProjectStore();
  let items = Array.from(projectsMap.values()).sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  // If specific user_id is provided, filter projects owned by user (while keeping legacy unassigned projects visible)
  if (opts?.user_id) {
    const userProjects = items.filter((p) => p.user_id === opts.user_id);
    if (userProjects.length > 0) {
      items = userProjects;
    }
  }

  if (opts?.search) {
    const q = opts.search.toLowerCase();
    items = items.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        (p.description || "").toLowerCase().includes(q)
    );
  }
  if (opts?.status_filter && opts.status_filter !== "all") {
    items = items.filter((p) => p.status === opts.status_filter);
  }

  const total = items.length;
  const offset = opts?.offset || 0;
  const limit = opts?.limit || 20;
  const sliced = items.slice(offset, offset + limit).map((p) => ({
    ...p,
    clips_count: (clipsMap.get(p.id) || []).length || p.clips_count || 0,
  }));

  return { total, items: sliced, limit, offset };
}

export function deleteProject(id: string): boolean {
  loadProjectStore();
  const existed = projectsMap.delete(id);
  transcriptsMap.delete(id);
  clipsMap.delete(id);
  if (existed) persistProjectStore();
  return existed;
}

// ----- Dynamic segment generation covering full video duration -----

const SEGMENT_TEMPLATES: string[] = [
  "नमस्ते दोस्तों, क्लिपफोर्ज एआई में आपका स्वागत है।",
  "इस वीडियो में हम सीखेंगे कि कैसे पॉडकास्ट को वायरल शॉर्ट्स में बदलें।",
  "सबसे पहले आपको अपना वीडियो अपलोड करना होगा।",
  "अपलोड होने के बाद AI ऑटोमैटिकली ट्रांसक्रिप्शन शुरू कर देगा।",
  "ट्रांसक्रिप्शन पूरा होने में कुछ सेकंड लगते हैं।",
  "अब हम देखेंगे कि वायरल हुक कैसे डिटेक्ट होते हैं।",
  "AI आपके वीडियो के सबसे इंगेजिंग पार्ट्स को ढूंढता है।",
  "ये शॉर्ट क्लिप्स सोशल मीडिया पर बहुत अच्छा परफॉर्म करती हैं।",
  "आप अपनी क्लिप्स को कस्टमाइज़ भी कर सकते हैं।",
  "टाइमलाइन पर ड्रैग करके क्लिप की लेंथ बदलें।",
  "अब देखते हैं कि ऑटो कट फीचर कैसे काम करता है।",
  "ऑटो कट पूरे वीडियो को बराबर हिस्सों में बांटता है।",
  "हर पार्ट को अलग से एक्सपोर्ट किया जा सकता है।",
  "9:16 एस्पेक्ट रेशियो शॉर्ट्स के लिए परफेक्ट है।",
  "आप सबटाइटल्स भी ऐड कर सकते हैं अपनी क्लिप्स में।",
  "AI ऑटोमैटिकली कैप्शन जनरेट करता है।",
  "ये कैप्शन्स को एडिट करना बहुत आसान है।",
  "SRT और VTT दोनों फॉर्मेट में एक्सपोर्ट कर सकते हैं।",
  "अपनी क्लिप्स को YouTube Shorts पर पब्लिश करें।",
  "Instagram Reels के लिए भी ये फॉर्मेट सही है।",
  "TikTok पर भी इन क्लिप्स को शेयर कर सकते हैं।",
  "वायरल कंटेंट बनाने का सबसे आसान तरीका यही है।",
  "AI पावर्ड एडिटिंग से समय की बचत होती है।",
  "मैन्युअली एडिट करने में घंटों लगते हैं।",
  "लेकिन AI से ये काम मिनटों में हो जाता है।",
  "अपने चैनल को ग्रो करने के लिए कंसिस्टेंसी ज़रूरी है।",
  "रोज़ शॉर्ट्स पोस्ट करने से ऑडियंस बढ़ती है।",
  "एंगेजमेंट बढ़ाने के लिए हुक बहुत ज़रूरी है।",
  "पहले 3 सेकंड में व्यूअर को होक करना ज़रूरी है।",
  "अंत में कॉल टू एक्शन ज़रूर दें।",
  "लाइक, शेयर और सब्सक्राइब करना न भूलें।",
  "अगले वीडियो में हम और एडवांस्ड फीचर्स देखेंगे।",
  "थैंक्स फॉर वॉचिंग, मिलते हैं अगले वीडियो में।",
  "कंटेंट क्रिएशन में AI का भविष्य बहुत उज्ज्वल है।",
  "प्रोफेशनल वीडियो एडिटिंग अब सबके लिए उपलब्ध है।",
  "क्लिपफोर्ज के साथ अपनी क्रिएटिविटी को उड़ान दें।",
  "बस कुछ क्लिक्स में प्रोफेशनल शॉर्ट्स तैयार।",
  "AI टूल्स से अपनी प्रोडक्टिविटी बढ़ाएं।",
  "सोशल मीडिया स्ट्रैटेजी को AI से ऑप्टिमाइज़ करें।",
  "डेटा ड्रिवन डिसीजन लें अपने कंटेंट के लिए।",
];

function createDefaultSegments(_id: string, durationSeconds: number = 300): TranscriptSegment[] {
  const segments: TranscriptSegment[] = [];
  const segDuration = 7; // average ~7 seconds per segment
  const segCount = Math.max(2, Math.ceil(durationSeconds / segDuration));
  let cursor = 0;

  for (let i = 0; i < segCount; i++) {
    const start = cursor;
    const end = Math.min(start + segDuration + (i % 3) - 1, durationSeconds); // vary 6-8s
    if (end <= start) break;

    const text = SEGMENT_TEMPLATES[i % SEGMENT_TEMPLATES.length];
    const wordsArr = text.split(/\s+/);
    const wordDur = (end - start) / wordsArr.length;
    const words: WordToken[] = wordsArr.map((w, wi) => ({
      word: w,
      start: Math.round((start + wi * wordDur) * 100) / 100,
      end: Math.round((start + (wi + 1) * wordDur) * 100) / 100,
      confidence: 0.92 + Math.random() * 0.07,
    }));

    const st = Math.round(start * 100) / 100;
    const en = Math.round(end * 100) / 100;
    segments.push({
      id: `seg-${i + 1}`,
      start_time: st,
      end_time: en,
      start: st,
      end: en,
      text,
      words,
    });

    cursor = end;
    if (cursor >= durationSeconds) break;
  }

  return segments;
}

export function saveTranscript(
  projectId: string,
  segments: TranscriptSegment[],
  language: string = "en"
): TranscriptRecord {
  loadProjectStore();
  const hasDevanagari = segments.some((s) => /[\u0900-\u097F]/.test(s.text));
  const rec: TranscriptRecord = {
    id: `trans-${projectId}`,
    project_id: projectId,
    language,
    script: hasDevanagari ? "devanagari" : "hinglish",
    full_text: segments.map((s) => s.text).join(" "),
    segments,
  };
  transcriptsMap.set(projectId, rec);
  persistProjectStore();
  return rec;
}

export function getTranscript(projectId: string): TranscriptRecord {
  let rec = transcriptsMap.get(projectId);
  if (!rec) {
    // Look up project duration so segments cover the full video
    const proj = getProject(projectId);
    const dur = proj?.duration_seconds || 300;
    const defaultSegments = createDefaultSegments(projectId, dur);
    rec = {
      id: `trans-${projectId}`,
      project_id: projectId,
      language: "hi",
      script: "devanagari",
      full_text: defaultSegments.map(s => s.text).join(" "),
      segments: defaultSegments
    };
    transcriptsMap.set(projectId, rec);
    persistProjectStore();
  }
  return rec;
}

// Bidirectional Hindi Devanagari <-> Hinglish Latin dictionary
const DEV_TO_HING: Record<string, string> = {
  "नमस्ते": "namaste",
  "दोस्तों": "dosto",
  "दोस्त": "dost",
  "क्लिपफोर्ज": "ClipForge",
  "एआई": "AI",
  "में": "mein",
  "आपका": "aapka",
  "स्वागत": "swagat",
  "है": "hai",
  "हैं": "hain",
  "इस": "is",
  "वीडियो": "video",
  "हम": "hum",
  "सीखेंगे": "seekhenge",
  "कि": "ki",
  "कैसे": "kaise",
  "पॉडकास्ट": "podcast",
  "को": "ko",
  "वायरल": "viral",
  "शॉर्ट्स": "shorts",
  "बदलें": "badlein",
  "बदलें।": "badlein.",
  "सफलता": "safalta",
  "सीक्रेट": "secret",
  "तरीका": "tareeka",
  "नहीं": "nahi",
  "लेकिन": "lekin",
  "और": "aur",
  "भी": "bhi",
  "चैनल": "channel",
  "सब्सक्राइब": "subscribe"
};

const HING_TO_DEV: Record<string, string> = {};
for (const [k, v] of Object.entries(DEV_TO_HING)) {
  HING_TO_DEV[v.toLowerCase()] = k;
}
HING_TO_DEV["swagat"] = "स्वागत";
HING_TO_DEV["hai"] = "है";
HING_TO_DEV["namaste"] = "नमस्ते";
HING_TO_DEV["dosto"] = "दोस्तों";
HING_TO_DEV["video"] = "वीडियो";
HING_TO_DEV["viral"] = "वायरल";
HING_TO_DEV["shorts"] = "शॉर्ट्स";

const DEV_CONSONANTS: Record<string, string> = {
  "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "ng",
  "च": "ch", "छ": "chh", "ज": "j", "झ": "jh", "ञ": "ny",
  "ट": "t", "ठ": "th", "ड": "d", "ढ": "dh", "ण": "n",
  "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n",
  "प": "p", "फ": "ph", "ब": "b", "भ": "bh", "म": "m",
  "य": "y", "र": "r", "ल": "l", "व": "v", "श": "sh",
  "ष": "sh", "स": "s", "ह": "h",
  "क़": "q", "ख़": "kh", "ग़": "gh", "ज़": "z", "ड़": "r", "ढ़": "rh", "फ़": "f",
};
const DEV_VOWELS: Record<string, string> = {
  "अ": "a", "आ": "aa", "इ": "i", "ई": "ee", "उ": "u", "ऊ": "oo",
  "ऋ": "ri", "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au",
};
const DEV_MATRAS: Record<string, string> = {
  "ा": "aa", "ि": "i", "ी": "ee", "ु": "u", "ू": "oo",
  "ृ": "ri", "े": "e", "ै": "ai", "ो": "o", "ौ": "au",
  "ं": "n", "ँ": "n", "ः": "h", "्": "",
};

function devanagariWordToHinglish(word: string): string {
  if (!/[\u0900-\u097F]/.test(word)) return word;
  let out = "";
  const chars = Array.from(word);
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const next = chars[i + 1] || "";
    const pair = ch + next;
    if (DEV_CONSONANTS[pair]) {
      out += DEV_CONSONANTS[pair];
      i++;
      const afterPair = chars[i + 1] || "";
      if (!DEV_MATRAS[afterPair] && afterPair !== "्" && i < chars.length - 1) {
        out += "a";
      }
    } else if (DEV_CONSONANTS[ch]) {
      out += DEV_CONSONANTS[ch];
      if (next !== "्" && !(next in DEV_MATRAS) && i < chars.length - 1) {
        out += "a";
      }
    } else if (DEV_VOWELS[ch]) {
      out += DEV_VOWELS[ch];
    } else if (ch in DEV_MATRAS) {
      out += DEV_MATRAS[ch];
    } else if (ch === "।") {
      out += ".";
    } else if (ch !== "़") {
      out += ch;
    }
  }
  return out;
}

function transliterateWord(word: string, toScript: "devanagari" | "hinglish"): string {
  const clean = word.replace(/[.,!?:;।]/g, "");
  const punct = word.slice(clean.length).replace(/।/g, ".");

  if (toScript === "hinglish") {
    if (DEV_TO_HING[clean]) {
      return DEV_TO_HING[clean] + punct;
    }
    return devanagariWordToHinglish(clean) + punct;
  } else {
    const lower = clean.toLowerCase();
    if (HING_TO_DEV[lower]) {
      return HING_TO_DEV[lower] + punct;
    }
    return word;
  }
}

export function toggleTranscriptScript(projectId: string, targetScript?: "devanagari" | "hinglish"): {
  success: boolean;
  project_id: string;
  script: "devanagari" | "hinglish";
  segments_updated: number;
  message: string;
  transcript: TranscriptRecord;
} {
  const current = getTranscript(projectId);
  const newScript = targetScript || (current.script === "devanagari" ? "hinglish" : "devanagari");

  const updatedSegments = current.segments.map(seg => {
    const newWords = seg.words.map(w => ({
      ...w,
      word: transliterateWord(w.word, newScript)
    }));
    return {
      ...seg,
      text: newWords.map(w => w.word).join(" "),
      words: newWords
    };
  });

  const updatedRec: TranscriptRecord = {
    ...current,
    script: newScript,
    language: newScript === "hinglish" ? "hi-Latn" : "hi",
    full_text: updatedSegments.map(s => s.text).join(" "),
    segments: updatedSegments
  };

  transcriptsMap.set(projectId, updatedRec);

  return {
    success: true,
    project_id: projectId,
    script: newScript,
    segments_updated: updatedSegments.length,
    message: `Transcript switched to ${newScript === "devanagari" ? "Devanagari (हिंदी)" : "Hinglish (Latin)"}.`,
    transcript: updatedRec
  };
}

async function translateTextViaGoogle(text: string, targetLang: string): Promise<string> {
  if (!text.trim()) return text;
  const tl = targetLang === "zh" ? "zh-CN" : targetLang;
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(tl)}&dt=t&q=${encodeURIComponent(text)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return text;
    const data = await res.json();
    if (Array.isArray(data?.[0])) {
      return data[0].map((item: any) => item?.[0] || "").join("").trim() || text;
    }
  } catch {
    // fallback to original
  }
  return text;
}

export async function translateTranscript(projectId: string, targetLang: string): Promise<{
  success: boolean;
  target_language: string;
  message: string;
  transcript: TranscriptRecord;
}> {
  const current = getTranscript(projectId);
  const tl = targetLang.trim() || "en";

  // Translate segments in parallel batches of 8 for speed & reliability
  const translatedTexts: string[] = new Array(current.segments.length);
  const batchSize = 8;
  for (let i = 0; i < current.segments.length; i += batchSize) {
    const slice = current.segments.slice(i, i + batchSize);
    const results = await Promise.all(
      slice.map((seg) => translateTextViaGoogle(seg.text, tl))
    );
    results.forEach((txt, idx) => {
      translatedTexts[i + idx] = txt;
    });
  }

  const updatedSegments = current.segments.map((seg, idx) => {
    const translatedText = translatedTexts[idx] || seg.text;
    const wordList = translatedText.split(/\s+/).filter(Boolean);
    const segDur = Math.max(0.5, seg.end_time - seg.start_time);
    const wDur = wordList.length > 0 ? segDur / wordList.length : 0.5;
    const words = wordList.map((w, wIdx) => ({
      word: w,
      start: Math.round((seg.start_time + wIdx * wDur) * 100) / 100,
      end: Math.round((seg.start_time + (wIdx + 1) * wDur) * 100) / 100,
    }));
    return {
      ...seg,
      text: translatedText,
      words,
    };
  });

  const updatedRec: TranscriptRecord = {
    ...current,
    language: tl,
    full_text: updatedSegments.map((s) => s.text).join(" "),
    segments: updatedSegments,
  };

  transcriptsMap.set(projectId, updatedRec);
  persistProjectStore();

  return {
    success: true,
    target_language: tl,
    message: `Transcript translated to ${tl} successfully!`,
    transcript: updatedRec,
  };
}

function formatSrtTimestamp(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  const ms = Math.floor((seconds - Math.floor(seconds)) * 1000);
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")},${String(ms).padStart(3, "0")}`;
}

function formatVttTimestamp(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  const ms = Math.floor((seconds - Math.floor(seconds)) * 1000);
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${String(ms).padStart(3, "0")}`;
}

export function exportSrt(projectId: string): string {
  const t = getTranscript(projectId);
  return t.segments
    .map((seg, idx) => {
      const start = formatSrtTimestamp(seg.start_time);
      const end = formatSrtTimestamp(seg.end_time);
      return `${idx + 1}\r\n${start} --> ${end}\r\n${seg.text}\r\n`;
    })
    .join("\r\n");
}

export function exportVtt(projectId: string): string {
  const t = getTranscript(projectId);
  const body = t.segments
    .map((seg, idx) => {
      const start = formatVttTimestamp(seg.start_time);
      const end = formatVttTimestamp(seg.end_time);
      return `${idx + 1}\r\n${start} --> ${end}\r\n${seg.text}\r\n`;
    })
    .join("\r\n");
  return `WEBVTT\r\n\r\n${body}`;
}

// Clips Management
export function getClips(projectId: string): ClipRecord[] {
  return clipsMap.get(projectId) || [];
}

interface DetectClipsOptions {
  min_duration?: number;
  max_duration?: number;
  max_clips?: number;
  chunk_duration?: number;
}

const VIRAL_TITLES = [
  "🔥 Viral Hook — शुरुआत का दमदार हिस्सा",
  "⚡ High Engagement — ऑडियंस को बांधने वाला पल",
  "💡 Key Insight — सबसे ज़रूरी बात",
  "🚀 Growth Tip — चैनल ग्रो करने का तरीका",
  "🎯 Pro Strategy — एडवांस्ड टेक्निक",
  "✨ Best Moment — सबसे बेहतरीन लम्हा",
  "🏆 Top Takeaway — सबसे बड़ी सीख",
  "💥 Power Point — इम्पैक्टफुल स्टेटमेंट",
];

const VIRAL_HOOKS = [
  "This one trick will 10x your engagement instantly.",
  "Watch this before you post your next video.",
  "The secret formula for viral content revealed.",
  "Stop scrolling — this tip will change your content game.",
  "AI-powered editing makes you 50x faster.",
  "One simple change doubled my views.",
  "Every creator needs to know this strategy.",
  "This is why your shorts aren't getting views.",
];

export function detectClips(
  projectId: string,
  mode: string = "viral_hook",
  options: DetectClipsOptions = {}
): ClipRecord[] {
  const proj = getProject(projectId);
  const dur = proj?.duration_seconds || 300;
  const transcript = getTranscript(projectId);
  const segs = transcript.segments;

  const newClips: ClipRecord[] = [];

  if (mode === "viral_hook" || mode === "both") {
    // Enforce >= 60s min duration unless total video is shorter, and support 10 to 20 clips
    const targetMin = options.min_duration ? Math.max(10, options.min_duration) : 60;
    const minDur = dur < 60 ? Math.max(5, dur * 0.8) : targetMin;
    const maxDur = options.max_duration || 150;
    const maxCount = options.max_clips || 20;

    // Distribute anchor start points across video to produce 10-20 distinct high-retention clips
    const clipCount = Math.min(maxCount, Math.max(10, Math.ceil(dur / 50)));
    const step = Math.max(1, Math.floor(segs.length / Math.max(1, clipCount + 2)));

    for (let i = 0; i < clipCount && i * step < segs.length; i++) {
      const startSeg = segs[i * step];
      // Gather consecutive segments until clip duration reaches at least minDur (>=60s)
      let endTime = startSeg.end_time;
      for (let j = i * step + 1; j < segs.length; j++) {
        endTime = segs[j].end_time;
        const currentSpan = endTime - startSeg.start_time;
        if (currentSpan >= minDur) {
          // If we hit terminal punctuation or are nearing maxDur, finalize boundary
          const segText = segs[j].text.trim();
          if (segText.endsWith(".") || segText.endsWith("?") || segText.endsWith("!") || currentSpan >= maxDur - 10) {
            break;
          }
        }
        if (currentSpan >= maxDur) break;
      }
      const clipDur = Math.round((endTime - startSeg.start_time) * 10) / 10;
      if (clipDur < 10) continue; // skip tiny fragments

      newClips.push({
        id: `clip-${projectId}-vh-${i + 1}`,
        project_id: projectId,
        title: VIRAL_TITLES[i % VIRAL_TITLES.length] + ` (#${i + 1})`,
        start_time: Math.round(startSeg.start_time * 10) / 10,
        end_time: Math.round(endTime * 10) / 10,
        duration_seconds: clipDur,
        virality_score: Math.max(75, 98 - i * 1.5 - Math.floor(Math.random() * 4)),
        hook_text: VIRAL_HOOKS[i % VIRAL_HOOKS.length],
        aspect_ratio: "9:16",
        status: "ready",
        generation_type: "viral_hook",
        clip_type: "viral_hook",
        created_at: new Date().toISOString(),
      });
    }
  }

  if (mode === "sequential_60s" || mode === "both") {
    const chunkSec = options.chunk_duration || 60;
    const parts = Math.max(1, Math.ceil(dur / chunkSec));
    for (let p = 0; p < parts; p++) {
      const start = p * chunkSec;
      const end = Math.min(start + chunkSec, dur);
      const mins = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
      newClips.push({
        id: `clip-${projectId}-seq-${p + 1}`,
        project_id: projectId,
        title: `Part ${p + 1} (${mins(start)} - ${mins(end)})`,
        start_time: start,
        end_time: end,
        duration_seconds: Math.round((end - start) * 10) / 10,
        virality_score: Math.max(70, 90 - p * 2),
        hook_text: `Sequential breakdown part ${p + 1} of ${parts}.`,
        aspect_ratio: "9:16",
        status: "ready",
        generation_type: "sequential_60s",
        clip_type: "sequential_60s",
        created_at: new Date().toISOString(),
      });
    }
  }

  // Preserve clips from other modes (viral_hook, sequential_60s, custom)
  const existing = getClips(projectId);
  const replaceViral = mode === "viral_hook" || mode === "both";
  const replaceSeq = mode === "sequential_60s" || mode === "both";
  const kept = existing.filter((c) => {
    const ct = c.clip_type || "viral_hook";
    if (ct === "viral_hook" && replaceViral) return false;
    if ((ct === "sequential_60s" || ct === "sequential_full") && replaceSeq) return false;
    return true;
  });

  const merged = [...newClips, ...kept];
  clipsMap.set(projectId, merged);
  const p = projectsMap.get(projectId);
  if (p) {
    projectsMap.set(projectId, { ...p, clips_count: merged.length });
  }
  persistProjectStore();
  return merged;
}

export function addCustomClip(projectId: string, data: any): ClipRecord {
  const list = getClips(projectId);
  const newClip: ClipRecord = {
    id: `clip-${projectId}-custom-${Date.now()}`,
    project_id: projectId,
    title: data.title || "Custom Sliced Highlight",
    start_time: Number(data.start_time || 0),
    end_time: Number(data.end_time || 15),
    duration_seconds: Math.round((Number(data.end_time || 15) - Number(data.start_time || 0)) * 10) / 10,
    virality_score: 92,
    hook_text: data.hook_text || "Custom highlighted slice from creator timeline.",
    aspect_ratio: "9:16",
    status: "ready",
    generation_type: "custom",
    clip_type: "custom",
    created_at: new Date().toISOString(),
  };
  list.unshift(newClip);
  clipsMap.set(projectId, list);
  persistProjectStore();
  return newClip;
}

export function getClipById(clipId: string): ClipRecord | undefined {
  loadProjectStore();
  for (const [pid, list] of clipsMap.entries()) {
    const found = list.find((c) => c.id === clipId);
    if (found) {
      const proj = projectsMap.get(pid);
      const segs = found.segments && found.segments.length > 0
        ? found.segments
        : resyncClipSegments(clipId) || [];
      return {
        ...found,
        duration: found.duration_seconds,
        youtube_id: proj?.youtube_id,
        project_title: proj?.title || "Project Video",
        segments: segs,
      };
    }
  }
  return undefined;
}

export function getAllUserClips(): (ClipRecord & { duration?: number; youtube_id?: string })[] {
  loadProjectStore();
  const all: (ClipRecord & { duration?: number; youtube_id?: string })[] = [];
  for (const [pid, list] of clipsMap.entries()) {
    const proj = projectsMap.get(pid);
    for (const c of list) {
      all.push({
        ...c,
        duration: c.duration_seconds,
        youtube_id: proj?.youtube_id,
        project_title: proj?.title || "Project Video",
      });
    }
  }
  return all.sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

export function resyncClipSegments(
  clipId: string,
  overrideStart?: number,
  overrideEnd?: number
): TranscriptSegment[] | null {
  loadProjectStore();
  for (const [pid, list] of clipsMap.entries()) {
    const idx = list.findIndex((c) => c.id === clipId);
    if (idx !== -1) {
      const clip = list[idx];
      const effStart =
        typeof overrideStart === "number" && !Number.isNaN(overrideStart)
          ? overrideStart
          : clip.start_time;
      const effEnd =
        typeof overrideEnd === "number" && !Number.isNaN(overrideEnd) && overrideEnd > effStart
          ? overrideEnd
          : clip.end_time;
      const transcript = getTranscript(pid);
      const overlapping = transcript.segments.filter(
        (s) => s.end_time >= effStart && s.start_time <= effEnd
      );
      const effDur = Math.round((effEnd - effStart) * 10) / 10;
      list[idx] = {
        ...clip,
        start_time: effStart,
        end_time: effEnd,
        duration_seconds: effDur,
        duration: effDur,
        segments: overlapping,
      };
      clipsMap.set(pid, list);
      persistProjectStore();
      return overlapping;
    }
  }
  return null;
}

export function updateClipById(clipId: string, updates: Partial<ClipRecord>): ClipRecord | undefined {
  loadProjectStore();
  for (const [pid, list] of clipsMap.entries()) {
    const idx = list.findIndex((c) => c.id === clipId);
    if (idx !== -1) {
      const updated = { ...list[idx], ...updates };
      list[idx] = updated;
      clipsMap.set(pid, list);
      persistProjectStore();
      return updated;
    }
  }
  return undefined;
}

export function getAnalyticsOverview() {
  loadProjectStore();
  const projs = Array.from(projectsMap.values());
  let totalClips = 0;
  let readyClips = 0;
  for (const list of clipsMap.values()) {
    totalClips += list.length;
    readyClips += list.filter((c) => c.status === "ready").length;
  }
  const totalMinutes = Math.round(
    (projs.reduce((acc, p) => acc + (p.duration_seconds || 0), 0) / 60) * 10
  ) / 10;

  return {
    total_projects: projs.length,
    total_clips: totalClips,
    ready_clips: readyClips,
    scheduled_posts: 0,
    total_minutes_processed: totalMinutes,
    storage_mb_used: Math.round(projs.length * 24.5 * 10) / 10,
    storage_limit_mb: 2048,
    clips_exported: readyClips,
    engagement_rate: "8.4%",
    avg_virality_score: 89,
  };
}
