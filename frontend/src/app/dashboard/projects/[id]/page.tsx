"use client";

import React, { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import DashboardLayout from "../../../../components/DashboardLayout";
import api from "../../../../lib/api";
import {
  Sparkles,
  Play,
  Pause,
  Scissors,
  Captions,
  FileText,
  Download,
  Search,
  CheckCircle2,
  AlertCircle,
  Clock,
  ArrowRight,
  TrendingUp,
  Settings,
  Edit2,
  Check,
  Languages,
  RefreshCw,
  Plus
} from "lucide-react";

export default function ProjectWorkspacePage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params?.id as string;
  const videoRef = useRef<HTMLVideoElement>(null);
  const playerBoxRef = useRef<HTMLDivElement>(null);
  const [previewStart, setPreviewStart] = useState<number>(0);
  const [previewTrigger, setPreviewTrigger] = useState<number>(0);

  const [project, setProject] = useState<any>(null);
  const [transcript, setTranscript] = useState<any>(null);
  const [segments, setSegments] = useState<any[]>([]);
  const [clips, setClips] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Transcription state
  const [transcribing, setTranscribing] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState("auto");
  const [speedMode, setSpeedMode] = useState<"fast" | "balanced" | "accurate">("balanced");
  const [engineStatus, setEngineStatus] = useState<any>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Clip detection state (Enforcing min 60s viral hooks and 10-20 clips per video)
  const [detecting, setDetecting] = useState(false);
  const [minDuration, setMinDuration] = useState(60);
  const [maxDuration, setMaxDuration] = useState(150);
  const [maxClips, setMaxClips] = useState(20);
  const [chunkDuration, setChunkDuration] = useState<number>(60);
  const [generationMode, setGenerationMode] = useState<"viral_hook" | "sequential_60s" | "both">("viral_hook");
  const [activeClipTab, setActiveClipTab] = useState<"all" | "viral_hook" | "sequential_60s" | "custom">("all");

  // Full Video Slicer Modal state
  const [showFullVideoSlicerModal, setShowFullVideoSlicerModal] = useState(false);

  // Custom Clip Modal state
  const [showCustomClipModal, setShowCustomClipModal] = useState(false);
  const [customTitle, setCustomTitle] = useState("");
  const [customStart, setCustomStart] = useState<number>(0);
  const [customEnd, setCustomEnd] = useState<number>(30);
  const [customFraming, setCustomFraming] = useState<string>("center");
  const [creatingCustomClip, setCreatingCustomClip] = useState<boolean>(false);

  // Transcript search & editing
  const [transcriptSearch, setTranscriptSearch] = useState("");
  const [editingSegmentId, setEditingSegmentId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const [downloadingClipId, setDownloadingClipId] = useState<string | null>(null);
  const [downloadQuality, setDownloadQuality] = useState<string>("1080p");
  const [enhanceQuality, setEnhanceQuality] = useState<boolean>(true);

  const handleDownloadClip = async (clipId: string, clipTitle: string, clipStart?: number, clipEnd?: number) => {
    setDownloadingClipId(clipId);
    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("clipforge_token") || "" : "";
      const safeTitle = (clipTitle || "clip").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "_") || "clip";
      const params = new URLSearchParams({
        quality: downloadQuality,
        enhance: enhanceQuality ? "1" : "0",
      });
      if (typeof clipStart === "number" && typeof clipEnd === "number" && clipEnd > clipStart) {
        params.set("start", String(clipStart));
        params.set("end", String(clipEnd));
      }
      if (project?.youtube_id) params.set("ytId", String(project.youtube_id));
      if (token) params.set("token", token);
      const dlUrl = `/api/render/${encodeURIComponent(clipId)}/download?${params.toString()}`;
      const link = document.createElement("a");
      link.href = dlUrl;
      link.download = `${safeTitle}_${downloadQuality}${enhanceQuality ? "_enhanced" : ""}.mp4`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err: any) {
      alert("Download failed: " + (err?.message || "Unknown error"));
    } finally {
      setTimeout(() => setDownloadingClipId(null), 1500);
    }
  };

  // Transliteration & Translation state
  const [transliterating, setTransliterating] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [targetLang, setTargetLang] = useState("hi");

  const handleTransliterate = async () => {
    setTransliterating(true);
    try {
      const res = await api.post(`/transcripts/${projectId}/transliterate`, {});
      await loadProjectData();
      const scriptLabel = res.data.script === "devanagari" ? "Devanagari (हिंदी)" : "Hinglish (Latin)";
      alert(`Script switched to ${scriptLabel}! ${res.data.segments_updated || 0} segments updated.`);
    } catch (e: any) {
      alert(e.response?.data?.detail || "Transliteration failed");
    } finally {
      setTransliterating(false);
    }
  };

  const handleTranslate = async () => {
    setTranslating(true);
    try {
      const res = await api.post(`/transcripts/${projectId}/translate`, {
        target_language: targetLang,
      });
      await loadProjectData();
      alert(`Transcript translated to ${res.data.target_language || targetLang} successfully!`);
    } catch (e: any) {
      alert(e.response?.data?.detail || "Translation failed");
    } finally {
      setTranslating(false);
    }
  };

  const handleCreateCustomClip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (customEnd <= customStart) {
      alert("End time must be greater than start time");
      return;
    }
    setCreatingCustomClip(true);
    try {
      const res = await api.post(`/clips/${projectId}/custom`, {
        title: customTitle.trim() || `${project?.title || "Video"} Highlight (${customStart}s - ${customEnd}s)`,
        start_time: Number(customStart),
        end_time: Number(customEnd),
        aspect_ratio: "9:16",
        framing_mode: customFraming
      });
      setClips((prev) => [res.data, ...(Array.isArray(prev) ? prev : [])]);
      setActiveClipTab("custom");
      setShowCustomClipModal(false);
      // Immediately navigate to the clip editor with auto-synchronized captions
      router.push(`/dashboard/editor/${res.data.id}`);
    } catch (err: any) {
      alert("Failed to create custom clip: " + (err.response?.data?.detail || err.message));
    } finally {
      setCreatingCustomClip(false);
    }
  };

  const loadProjectData = async () => {
    try {
      const [projRes, transRes, clipsRes, engineRes] = await Promise.all([
        api.get(`/projects/${projectId}`),
        api.get(`/transcripts/${projectId}`),
        api.get(`/clips/${projectId}`),
        api.get(`/transcripts/engine-status`).catch(() => ({ data: null }))
      ]);
      setProject(projRes.data);
      setTranscript(transRes.data.transcript);
      setSegments(transRes.data.segments || []);
      const allClips = clipsRes.data || [];
      setClips(allClips);

      // Auto-focus the tab that has clips if current active tab is empty
      if (allClips.length > 0) {
        const hasViral = allClips.some((c: any) => !c.clip_type || c.clip_type === "viral_hook");
        const hasSequential = allClips.some((c: any) => c.clip_type === "sequential_60s" || c.clip_type === "sequential_full");
        const hasCustom = allClips.some((c: any) => c.clip_type === "custom");

        setActiveClipTab((currentTab) => {
          if (currentTab === "viral_hook" && !hasViral) {
            if (hasSequential) return "sequential_60s";
            if (hasCustom) return "custom";
            return "all";
          }
          return currentTab;
        });
      }

      if (engineRes?.data) {
        setEngineStatus(engineRes.data);
      }
      if (projRes.data.status === "transcribing") {
        setTranscribing(true);
      }
    } catch (e) {
      console.error("Error loading project workspace", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProjectData();
  }, [projectId]);

  // Active elapsed ticker during transcription
  useEffect(() => {
    let timer: any;
    if (transcribing) {
      timer = setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);
    } else {
      setElapsedSeconds(0);
    }
    return () => clearInterval(timer);
  }, [transcribing]);

  // Polling while transcribing
  useEffect(() => {
    let interval: any;
    if (transcribing) {
      interval = setInterval(async () => {
        try {
          const res = await api.get(`/projects/${projectId}`);
          if (res.data.status === "transcribed" || (res.data.status === "ready" && transcript)) {
            setTranscribing(false);
            await loadProjectData();
          } else if (res.data.status === "failed") {
            setTranscribing(false);
            alert("Transcription failed: " + (res.data.error_message || "Unknown error"));
            await loadProjectData();
          }
        } catch (e) {
          // ignore transient poll error
        }
      }, 2000);
    }
    return () => clearInterval(interval);
  }, [transcribing, projectId, transcript]);

  const handleStartTranscription = async () => {
    setTranscribing(true);
    setElapsedSeconds(0);
    try {
      await api.post(`/transcripts/${projectId}/transcribe`, null, {
        params: {
          language: selectedLanguage !== "auto" ? selectedLanguage : undefined,
          speed_mode: speedMode
        }
      });
      // Start polling status smoothly
      setTimeout(async () => {
        try {
          await loadProjectData();
        } catch {}
      }, 1000);
    } catch (e: any) {
      alert(e.response?.data?.detail || "Failed to start transcription");
      setTranscribing(false);
    }
  };

  const handleDetectClips = async (
    overrideMode?: "viral_hook" | "sequential_60s" | "both",
    overrideChunkDuration?: number
  ) => {
    setDetecting(true);
    const modeToUse = (typeof overrideMode === "string") ? overrideMode : generationMode;
    const durToUse = overrideChunkDuration || chunkDuration;
    try {
      const res = await api.post(`/clips/${projectId}/detect`, {
        min_duration: minDuration,
        max_duration: maxDuration,
        max_clips: maxClips,
        mode: modeToUse,
        chunk_duration: durToUse
      });
      setClips(res.data.clips || []);
      setActiveClipTab("all");
      setShowFullVideoSlicerModal(false);
      loadProjectData();
    } catch (e: any) {
      alert(e.response?.data?.detail || "Clip detection failed");
    } finally {
      setDetecting(false);
    }
  };

  const handleSeek = (time: number) => {
    playerBoxRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    if (project?.youtube_id) {
      setPreviewStart(Math.max(0, Math.floor(time)));
      setPreviewTrigger((prev) => prev + 1);
      return;
    }
    if (videoRef.current) {
      videoRef.current.currentTime = time;
      videoRef.current.play();
    }
  };

  const handleSaveSegmentEdit = async (segmentId: string) => {
    try {
      await api.put(`/transcripts/${projectId}/segments/${segmentId}`, {
        text: editingText
      });
      setSegments(segments.map(s => s.id === segmentId ? { ...s, text: editingText } : s));
      setEditingSegmentId(null);
    } catch (e) {
      alert("Failed to update segment");
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="py-24 text-center text-slate-400">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent mx-auto mb-3" />
          <p className="text-sm font-medium">Loading project workspace...</p>
        </div>
      </DashboardLayout>
    );
  }

  if (!project) {
    return (
      <DashboardLayout>
        <div className="py-24 text-center text-slate-400">
          <p>Project not found.</p>
        </div>
      </DashboardLayout>
    );
  }

  const filteredSegments = (Array.isArray(segments) ? segments : []).filter(s =>
    (s?.text || "").toLowerCase().includes((transcriptSearch || "").toLowerCase())
  );

  return (
    <DashboardLayout>
      <div className="space-y-8">
        {/* Project Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-800 pb-6">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Link href="/dashboard/projects" className="text-xs text-indigo-400 hover:underline">
                &larr; Projects
              </Link>
              <span className="text-slate-600">&bull;</span>
              <span className="text-xs text-slate-400 font-mono">{project.original_filename}</span>
            </div>
            <h1 className="text-2xl font-extrabold text-white tracking-tight">{project.title}</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                if (videoRef.current) {
                  const curr = Math.round(videoRef.current.currentTime * 10) / 10;
                  setCustomStart(curr);
                  setCustomEnd(Math.min(Math.round(project.duration_seconds || (curr + 30)), curr + 30));
                }
                setCustomTitle(`${project.title} Custom Highlight`);
                setShowCustomClipModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-3.5 py-2 text-xs font-bold text-indigo-300 hover:bg-indigo-500/20 transition shadow-sm"
              title="Manually create a custom clip from any part of the video with auto-sliced subtitles"
            >
              <Scissors className="h-4 w-4 text-indigo-400" />
              <span>✏️ Custom Clip</span>
            </button>

            {transcript && (
              <>
                <button
                  type="button"
                  onClick={() => setShowFullVideoSlicerModal(true)}
                  disabled={detecting}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-2 text-xs font-bold text-cyan-300 hover:bg-cyan-500/20 transition shadow-sm disabled:opacity-50"
                  title="Chop entire video sequentially into custom-duration clips (e.g. 30s, 45s, 60s, 90s)"
                >
                  <Clock className="h-4 w-4 text-cyan-400" />
                  <span>✂️ Full Video Slicer ({chunkDuration}s)</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDetectClips("viral_hook")}
                  disabled={detecting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-600 to-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-md hover:from-pink-500 hover:to-indigo-500 transition disabled:opacity-50"
                  title="Automatically finds top viral hook clips and punchlines"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>{detecting && generationMode === "viral_hook" ? "Detecting..." : "🔥 Detect AI Clips (Hooks)"}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Workspace Main 2-Column Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Column: Video Player & Detected Clips (7 cols) */}
          <div className="lg:col-span-7 space-y-6">
            {/* Video Player Box */}
            <div ref={playerBoxRef} className="rounded-2xl border border-slate-800 bg-black overflow-hidden shadow-2xl relative aspect-video flex items-center justify-center">
              {project?.youtube_id ? (
                <iframe
                  key={`${project.youtube_id}-${previewTrigger}`}
                  src={`https://www.youtube.com/embed/${project.youtube_id}?start=${previewStart}&autoplay=${previewTrigger > 0 ? 1 : 0}&rel=0`}
                  title={project.title || "YouTube video player"}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <video
                  ref={videoRef}
                  src={project?.file_path ? `/storage/uploads/${project.user_id}/${project.file_path.split(/[\\/]/).pop()}` : ""}
                  controls
                  className="w-full h-full object-contain"
                />
              )}
            </div>

            {/* Video Technical Specs Bar */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
              <div className="flex items-center gap-4">
                <span><strong>Duration:</strong> {Math.round(project.duration_seconds || 0)}s</span>
                <span><strong>Resolution:</strong> {project.width || 0}x{project.height || 0}</span>
                <span><strong>FPS:</strong> {project.fps || 30}</span>
                <span><strong>Codec:</strong> {project.video_codec || "h264"}</span>
              </div>
              <span className="text-indigo-400 font-semibold">{(Array.isArray(clips) ? clips : []).length} Clips Extracted</span>
            </div>

            {/* Detected Candidate Clips Section */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <Scissors className="h-4 w-4 text-pink-400" />
                    <span>Candidate Short Clips</span>
                  </h3>
                  <p className="text-xs text-slate-400">Viral hook highlights & full-length sequential 60s parts</p>
                </div>

                {transcript && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDetectClips("viral_hook")}
                      disabled={detecting}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-pink-600 px-3.5 py-2 text-xs font-bold text-white shadow hover:from-amber-400 hover:to-pink-500 transition disabled:opacity-50"
                      title="Generates multiple clips focusing on high-curiosity hooks and punchlines"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>{detecting && generationMode === "viral_hook" ? "Detecting..." : "🔥 Auto Cut (Viral Hooks)"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDetectClips("sequential_60s")}
                      disabled={detecting}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-600 to-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow hover:from-cyan-500 hover:to-indigo-500 transition disabled:opacity-50"
                      title="Chops 100% of the video sequentially into consecutive ~60-second parts (Part 1, Part 2...)"
                    >
                      <Scissors className="h-3.5 w-3.5" />
                      <span>{detecting && generationMode === "sequential_60s" ? "Slicing..." : "✂️ Slice Full Video (60s Parts)"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCustomClipModal(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Custom Clip</span>
                    </button>
                    <select
                      value={downloadQuality}
                      onChange={(e) => setDownloadQuality(e.target.value)}
                      className="rounded-xl border border-emerald-500/40 bg-slate-900 px-2.5 py-2 text-xs font-bold text-emerald-300 outline-none cursor-pointer"
                      title="Select Download Quality"
                    >
                      <option value="4k">4K (2160p)</option>
                      <option value="2k">2K (1440p)</option>
                      <option value="1080p">1080p HD</option>
                      <option value="720p">720p HD</option>
                      <option value="480p">480p SD</option>
                      <option value="360p">360p Fast</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setEnhanceQuality((v) => !v)}
                      className={`rounded-xl border px-2.5 py-2 text-xs font-bold transition ${
                        enhanceQuality
                          ? "border-amber-500/40 bg-amber-500/20 text-amber-300"
                          : "border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200"
                      }`}
                      title="AI HD Quality Enhancement"
                    >
                      ✨ Enhance {enhanceQuality ? "ON" : "OFF"}
                    </button>
                  </div>
                )}
              </div>

              {/* Tabs for Clip Modes */}
              {(Array.isArray(clips) ? clips : []).length > 0 && (
                <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setActiveClipTab("viral_hook")}
                    className={`px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 ${
                      activeClipTab === "viral_hook"
                        ? "bg-pink-600 text-white shadow"
                        : "text-slate-400 hover:text-slate-200 bg-slate-900/60"
                    }`}
                  >
                    <span>🔥 Viral Hooks</span>
                    <span className="px-1.5 py-0.2 rounded-full bg-black/40 text-[10px]">
                      {(Array.isArray(clips) ? clips : []).filter(c => !c.clip_type || c.clip_type === "viral_hook").length}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveClipTab("sequential_60s")}
                    className={`px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 ${
                      activeClipTab === "sequential_60s"
                        ? "bg-cyan-600 text-white shadow"
                        : "text-slate-400 hover:text-slate-200 bg-slate-900/60"
                    }`}
                  >
                    <span>✂️ Full Video Series</span>
                    <span className="px-1.5 py-0.2 rounded-full bg-black/40 text-[10px]">
                      {(Array.isArray(clips) ? clips : []).filter(c => c.clip_type === "sequential_60s" || c.clip_type === "sequential_full").length}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveClipTab("custom")}
                    className={`px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 ${
                      activeClipTab === "custom"
                        ? "bg-violet-600 text-white shadow"
                        : "text-slate-400 hover:text-slate-200 bg-slate-900/60"
                    }`}
                  >
                    <span>✏️ Custom Clips</span>
                    <span className="px-1.5 py-0.2 rounded-full bg-black/40 text-[10px]">
                      {(Array.isArray(clips) ? clips : []).filter(c => c.clip_type === "custom").length}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveClipTab("all")}
                    className={`px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 ${
                      activeClipTab === "all"
                        ? "bg-slate-700 text-white shadow"
                        : "text-slate-400 hover:text-slate-200 bg-slate-900/60"
                    }`}
                  >
                    <span>⭐ All ({(Array.isArray(clips) ? clips : []).length})</span>
                  </button>
                </div>
              )}

              {clips.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center space-y-4 bg-slate-900/30">
                  <Sparkles className="h-8 w-8 text-indigo-400 mx-auto" />
                  <h4 className="text-sm font-bold text-white">No clips generated yet</h4>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    {transcript
                      ? "Select how you want to create clips: auto-detect viral hooks, slice the full video by custom seconds, or choose manual boundaries."
                      : "Transcribe this video first using faster-whisper to unlock highlight detection."}
                  </p>
                  {transcript && (
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => handleDetectClips("viral_hook")}
                        disabled={detecting}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-pink-600 px-4 py-2 text-xs font-bold text-white shadow hover:from-amber-400 hover:to-pink-500 disabled:opacity-50"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>{detecting && generationMode === "viral_hook" ? "Analyzing..." : "🔥 Generate Viral Hooks"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowFullVideoSlicerModal(true)}
                        disabled={detecting}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-600 to-indigo-600 px-4 py-2 text-xs font-bold text-white shadow hover:from-cyan-500 hover:to-indigo-500 disabled:opacity-50"
                      >
                        <Clock className="h-3.5 w-3.5" />
                        <span>✂️ Slice Full Video ({chunkDuration}s)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowCustomClipModal(true)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition"
                      >
                        <Scissors className="h-3.5 w-3.5 text-indigo-400" />
                        <span>✏️ Create Custom Clip</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-6">
                  {(() => {
                    const safeClips = Array.isArray(clips) ? clips : [];
                    const viralClips = safeClips.filter(c => !c.clip_type || c.clip_type === "viral_hook");
                    const seqClips = safeClips.filter(c => c.clip_type === "sequential_60s" || c.clip_type === "sequential_full");
                    const customClips = safeClips.filter(c => c.clip_type === "custom");

                    const renderClipCard = (clip: any) => {
                      const score = clip.viral_score || clip.virality_score || 75;
                      const isHigh = score >= 85;
                      const isSequential = clip.clip_type === "sequential_60s" || clip.clip_type === "sequential_full";
                      const isCustom = clip.clip_type === "custom";
                      const breakdown = clip.score_breakdown || {};
                      const curve = clip.retention_curve || breakdown.retention_curve || [];
                      const assessment = clip.assessment || breakdown.assessment || {};
                      const grade = assessment.grade || (score >= 90 ? "A+" : (score >= 80 ? "A" : (score >= 70 ? "B" : "C")));

                      return (
                        <div
                          key={clip.id}
                          className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-3.5 hover:border-pink-500/40 transition shadow-lg"
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-bold text-white">{clip.title}</span>
                                {isSequential && (
                                  <span className="px-2 py-0.5 rounded-md bg-cyan-500/10 border border-cyan-500/30 text-[10px] font-bold text-cyan-300">
                                    ✂️ 60s Chapter Part
                                  </span>
                                )}
                                {!isSequential && !isCustom && (
                                  <span className="px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/30 text-[10px] font-bold text-amber-300">
                                    🔥 Viral Hook
                                  </span>
                                )}
                                {isCustom && (
                                  <span className="px-2 py-0.5 rounded-md bg-violet-500/10 border border-violet-500/30 text-[10px] font-bold text-violet-300">
                                    ✏️ Custom
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-400 mt-1 line-clamp-1 italic">
                                &ldquo;{clip.hook_text}&rdquo;
                              </p>
                            </div>

                            {/* Opus Clip-Style Virality Score Badge */}
                            <div className="flex flex-col items-end shrink-0">
                              <div className={`px-2.5 py-1 rounded-xl flex items-center gap-1.5 text-xs font-extrabold border shadow-sm ${
                                isHigh
                                  ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300 shadow-emerald-950/40"
                                  : "bg-indigo-500/15 border-indigo-500/40 text-indigo-300"
                              }`}>
                                <TrendingUp className="h-3.5 w-3.5" />
                                <span>{score}/100</span>
                                <span className="px-1.5 py-0.2 rounded bg-white/10 text-[10px] font-black">{grade}</span>
                              </div>
                              <span className="text-[10px] text-slate-400 font-semibold mt-0.5">Opus Viral Score</span>
                            </div>
                          </div>

                          {/* Mini Audience Retention Curve */}
                          {curve && curve.length > 2 && (
                            <div className="bg-slate-950/70 p-2.5 rounded-xl border border-slate-800/80 space-y-1">
                              <div className="flex items-center justify-between text-[10px] text-slate-400">
                                <span className="flex items-center gap-1 font-semibold text-emerald-400">
                                  <TrendingUp className="h-2.5 w-2.5" /> Predicted Audience Retention Curve
                                </span>
                                <span className="font-mono text-[9px] text-slate-400">
                                  Hook: {Math.round(curve[1]?.percentage || 94)}% &bull; Finish: {Math.round(curve[curve.length - 1]?.percentage || 68)}%
                                </span>
                              </div>
                              <div className="relative h-8 w-full">
                                <svg viewBox="0 0 240 32" className="w-full h-full overflow-visible" preserveAspectRatio="none">
                                  <defs>
                                    <linearGradient id={`curveGrad-${clip.id}`} x1="0" y1="0" x2="0" y2="1">
                                      <stop offset="0%" stopColor="#10b981" stopOpacity="0.4" />
                                      <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                                    </linearGradient>
                                  </defs>
                                  {(() => {
                                    const maxTime = Math.max(1, clip.duration || curve[curve.length - 1].timestamp || 60);
                                    const pts = curve.map((p: any) => {
                                      const x = Math.min(240, Math.max(0, (p.timestamp / maxTime) * 240));
                                      const y = Math.min(32, Math.max(2, 32 - ((p.percentage - 25) / 75) * 30));
                                      return `${x.toFixed(1)},${y.toFixed(1)}`;
                                    });
                                    const pathD = `M ${pts.join(" L ")}`;
                                    const areaD = `M 0,32 L ${pts.join(" L ")} L 240,32 Z`;
                                    return (
                                      <>
                                        <path d={areaD} fill={`url(#curveGrad-${clip.id})`} />
                                        <path d={pathD} fill="none" stroke="#10b981" strokeWidth="2" strokeLinecap="round" />
                                      </>
                                    );
                                  })()}
                                </svg>
                              </div>
                            </div>
                          )}

                          {/* Recommendation Reason */}
                          {clip.reason && (
                            <p className="text-[11px] text-slate-400 bg-slate-950/60 p-2.5 rounded-lg border border-slate-800/80">
                              💡 <strong>Why:</strong> {clip.reason}
                            </p>
                          )}

                          {/* Footer Controls */}
                          <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-xs">
                            <span className="text-slate-400 font-mono">
                              {Number(clip.start_time ?? 0).toFixed(1)}s &rarr; {Number(clip.end_time ?? 0).toFixed(1)}s ({Math.round(clip.duration || 0)}s)
                            </span>

                            <div className="flex items-center gap-2 flex-wrap">
                              <button
                                onClick={() => handleSeek(Number(clip.start_time || 0))}
                                className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 transition"
                              >
                                Preview
                              </button>
                              <button
                                onClick={() => handleDownloadClip(clip.id, clip.title, Number(clip.start_time ?? 0), Number(clip.end_time ?? 30))}
                                disabled={downloadingClipId === clip.id}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 font-semibold hover:bg-emerald-500/20 transition disabled:opacity-50"
                                title="Download High-Definition MP4"
                              >
                                <Download className={`h-3 w-3 ${downloadingClipId === clip.id ? "animate-bounce" : ""}`} />
                                <span>{downloadingClipId === clip.id ? "Rendering..." : "Download"}</span>
                              </button>
                              <Link
                                href={`/dashboard/edit-video?clipId=${clip.id}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 font-semibold hover:bg-slate-700 transition"
                                title="Open in CapCut Full Suite Video Studio"
                              >
                                <span>Studio</span>
                              </Link>
                              <Link
                                href={`/dashboard/editor/${clip.id}`}
                                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-gradient-to-r from-indigo-600 to-pink-600 text-white font-semibold shadow hover:from-indigo-500 hover:to-pink-500 transition"
                              >
                                <span>Edit</span>
                                <ArrowRight className="h-3.5 w-3.5" />
                              </Link>
                            </div>
                          </div>
                        </div>
                      );
                    };

                    const sections = [
                      {
                        key: "viral_hook",
                        title: "🔥 Viral Hook Clips",
                        subtitle: "High-retention moments & punchlines detected by AI",
                        badgeClass: "bg-pink-500/15 text-pink-300 border-pink-500/30",
                        borderClass: "border-pink-500/20",
                        items: viralClips,
                      },
                      {
                        key: "sequential_60s",
                        title: "✂️ Full Video Series",
                        subtitle: "Sequential full-length parts covering the entire video",
                        badgeClass: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
                        borderClass: "border-cyan-500/20",
                        items: seqClips,
                      },
                      {
                        key: "custom",
                        title: "✏️ Custom Clips",
                        subtitle: "Creator-sliced custom start/end highlights",
                        badgeClass: "bg-violet-500/15 text-violet-300 border-violet-500/30",
                        borderClass: "border-violet-500/20",
                        items: customClips,
                      },
                    ];

                    const visibleSections =
                      activeClipTab === "all"
                        ? sections.filter((s) => s.items.length > 0)
                        : sections.filter((s) => s.key === activeClipTab);

                    if (visibleSections.length === 0 || visibleSections.every((s) => s.items.length === 0)) {
                      return (
                        <div className="p-6 rounded-2xl border border-slate-800 bg-slate-900/40 text-center text-xs text-slate-400">
                          No {activeClipTab === "sequential_60s" ? "sequential full video parts" : activeClipTab === "custom" ? "custom clips" : "viral hook clips"} found in this section. Click the buttons above to generate them!
                        </div>
                      );
                    }

                    return visibleSections.map((sec) => (
                      <div key={sec.key} className={`rounded-2xl border ${sec.borderClass} bg-slate-950/50 p-4 space-y-3`}>
                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
                          <div>
                            <h4 className="text-sm font-bold text-white">{sec.title}</h4>
                            <p className="text-[11px] text-slate-400">{sec.subtitle}</p>
                          </div>
                          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${sec.badgeClass}`}>
                            {sec.items.length} {sec.items.length === 1 ? "Clip" : "Clips"}
                          </span>
                        </div>
                        <div className="space-y-3">
                          {sec.items.map(renderClipCard)}
                        </div>
                      </div>
                    ));
                  })()}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Transcription & Interactive Viewer (5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Captions className="h-4 w-4 text-indigo-400" />
                  <span>Speech Transcription</span>
                </h3>
                {transcript && (
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 uppercase font-semibold">
                    {transcript.language} ready
                  </span>
                )}
              </div>

              {/* Project Error Banner if any */}
              {project.status === "failed" && project.error_message && (
                <div className="p-3.5 rounded-xl border border-red-500/30 bg-red-500/10 flex items-start gap-3 text-xs">
                  <AlertCircle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-bold text-red-300">Transcription Encountered An Issue</p>
                    <p className="text-red-200/80 leading-relaxed font-mono text-[11px]">{project.error_message}</p>
                  </div>
                </div>
              )}

              {!transcript ? (
                <div className="space-y-4 pt-2">
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Transcribe speech locally using faster-whisper with hardware acceleration. Word-level timestamps will be extracted for karaoke-style animated captions.
                  </p>

                  {/* Hardware Acceleration Indicator */}
                  {engineStatus && (
                    <div className="p-3 rounded-xl bg-slate-950/80 border border-indigo-500/30 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                        <span className="font-bold text-white">{engineStatus.hardware_badge}</span>
                      </div>
                      <span className="text-[11px] font-medium text-indigo-400 font-mono">
                        {engineStatus.speed_multiplier}
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-400">
                        Spoken Language
                      </label>
                      <select
                        value={selectedLanguage}
                        onChange={(e) => setSelectedLanguage(e.target.value)}
                        className="block w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none"
                      >
                        <option value="auto">⚡ Auto-Detect Language (Recommended - 99% Accurate)</option>
                        <option value="hi">🇮🇳 Hindi (हिंदी Devanagari)</option>
                        <option value="hinglish">🇮🇳 Hinglish (Roman Hindi)</option>
                        <option value="en">🌐 English (Global)</option>
                        <option value="es">🇪🇸 Spanish (Español)</option>
                        <option value="fr">🇫🇷 French (Français)</option>
                        <option value="de">🇩🇪 German (Deutsch)</option>
                        <option value="ja">🇯🇵 Japanese (日本語)</option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-400">
                        Speed Mode
                      </label>
                      <select
                        value={speedMode}
                        onChange={(e) => setSpeedMode(e.target.value as any)}
                        className="block w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none"
                      >
                        <option value="balanced">⚖️ Balanced (2x Beam - Recommended)</option>
                        <option value="fast">⚡ Turbo Fast (1x Greedy - Max Speed)</option>
                        <option value="accurate">🎯 Deep Accurate (4x Beam - Studio Precision)</option>
                      </select>
                    </div>
                  </div>

                  <button
                    onClick={handleStartTranscription}
                    disabled={transcribing}
                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 py-3 text-xs font-bold text-white shadow-lg shadow-indigo-600/20 hover:from-indigo-500 hover:to-purple-500 transition disabled:opacity-50"
                  >
                    {transcribing ? (
                      <div className="flex flex-col items-center justify-center py-0.5 gap-0.5">
                        <div className="flex items-center gap-2">
                          <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                          <span>Transcribing Audio ({speedMode.toUpperCase()})...</span>
                        </div>
                        <span className="text-[10px] text-indigo-200 font-mono">
                          Elapsed: {elapsedSeconds}s &bull; {engineStatus?.speed_multiplier || "Hardware Accelerated"}
                        </span>
                      </div>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        <span>Start Speech Transcription</span>
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Re-transcribe action toolbar */}
                  <div className="flex items-center justify-between text-xs pb-1 border-b border-slate-800">
                    <span className="text-slate-400 font-medium">
                      {segments.length} Spoken Lines Extracted
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm("Re-transcribe this video? This will update all existing subtitles with new timestamps.")) {
                          handleStartTranscription();
                        }
                      }}
                      disabled={transcribing}
                      className="text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1 transition"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>{transcribing ? `Transcribing... (${elapsedSeconds}s)` : "Re-Transcribe"}</span>
                    </button>
                  </div>
                  {/* Search and Export Bar */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
                      <input
                        type="text"
                        value={transcriptSearch}
                        onChange={(e) => setTranscriptSearch(e.target.value)}
                        placeholder="Search spoken words..."
                        className="w-full rounded-lg border border-slate-800 bg-slate-950 pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-indigo-500 outline-none"
                      />
                    </div>

                    <div className="flex items-center gap-1.5">
                      <a
                        href={`/api/transcripts/${projectId}/export/srt`}
                        title="Download SRT Subtitle File"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-800 bg-slate-950 text-[11px] font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition"
                      >
                        SRT
                      </a>
                      <a
                        href={`/api/transcripts/${projectId}/export/vtt`}
                        title="Download WebVTT Subtitle File"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-800 bg-slate-950 text-[11px] font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition"
                      >
                        VTT
                      </a>
                    </div>
                  </div>

                  {/* Clucap/ScaleReach AI Localization & Script Bar */}
                  <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5 space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-400 font-semibold flex items-center gap-1">
                        <Languages className="h-3.5 w-3.5 text-pink-400" />
                        <span>Localization & Transliteration</span>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleTransliterate}
                        disabled={transliterating}
                        title="Toggle Hindi Devanagari script to Latin Hinglish phonetics"
                        className="flex-1 min-w-[170px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-pink-600/20 border border-pink-500/40 text-[11px] font-bold text-pink-300 hover:bg-pink-600/30 transition disabled:opacity-50"
                      >
                        <span>🔤</span>
                        <span>{transliterating ? "Switching Script..." : "Script Switcher (Devanagari ⇄ Hinglish)"}</span>
                      </button>

                      <div className="flex items-center gap-1.5 flex-1 min-w-[200px]">
                        <select
                          value={targetLang}
                          onChange={(e) => setTargetLang(e.target.value)}
                          className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-[11px] text-white outline-none flex-1"
                        >
                          <option value="en">English (US)</option>
                          <option value="hi">Hindi (हिंदी)</option>
                          <option value="es">Spanish (Español)</option>
                          <option value="fr">French (Français)</option>
                          <option value="de">German (Deutsch)</option>
                          <option value="ja">Japanese (日本語)</option>
                          <option value="zh-CN">Chinese (中文)</option>
                          <option value="ar">Arabic (العربية)</option>
                          <option value="pt">Portuguese (Português)</option>
                          <option value="ru">Russian (Русский)</option>
                        </select>

                        <button
                          type="button"
                          onClick={handleTranslate}
                          disabled={translating}
                          className="px-3 py-1.5 rounded-lg bg-indigo-600 border border-indigo-500 text-[11px] font-bold text-white hover:bg-indigo-500 transition disabled:opacity-50"
                        >
                          {translating ? "Translating..." : "Translate"}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Scrollable Segment Timeline */}
                  <div className="h-[480px] overflow-y-auto space-y-2 pr-1 rounded-xl border border-slate-800/80 bg-slate-950 p-2 text-xs">
                    {filteredSegments.map((seg) => (
                      <div
                        key={seg.id}
                        className="group rounded-lg p-2.5 hover:bg-slate-900 border border-transparent hover:border-slate-800 transition text-left"
                      >
                        <div className="flex items-center justify-between mb-1">
                          <button
                            onClick={() => handleSeek(Number(seg.start_time ?? seg.start ?? 0))}
                            className="font-mono text-[10px] text-indigo-400 hover:underline flex items-center gap-1"
                          >
                            <Play className="h-2.5 w-2.5" />
                            <span>{Number(seg.start_time ?? seg.start ?? 0).toFixed(1)}s &rarr; {Number(seg.end_time ?? seg.end ?? 0).toFixed(1)}s</span>
                          </button>

                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => {
                                const sTime = Number(seg.start_time ?? seg.start ?? 0);
                                setCustomStart(Math.round(sTime * 10) / 10);
                                setCustomEnd(Math.round(Math.min(project.duration_seconds || (sTime + 35), sTime + 35) * 10) / 10);
                                setCustomTitle((seg.text || "Custom Highlight").slice(0, 45).trim());
                                setShowCustomClipModal(true);
                              }}
                              className="opacity-0 group-hover:opacity-100 px-1.5 py-0.5 rounded text-[10px] font-bold bg-pink-600/20 text-pink-300 hover:bg-pink-600/40 border border-pink-500/30 flex items-center gap-1 transition"
                              title="Create custom clip starting at this point"
                            >
                              <Scissors className="h-2.5 w-2.5" />
                              <span>Clip From Here</span>
                            </button>

                            {editingSegmentId !== seg.id && (
                              <button
                                onClick={() => {
                                  setEditingSegmentId(seg.id);
                                  setEditingText(seg.text);
                                }}
                                className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-indigo-400 transition"
                                title="Edit text"
                              >
                                <Edit2 className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </div>

                        {editingSegmentId === seg.id ? (
                          <div className="space-y-2 pt-1">
                            <input
                              type="text"
                              value={editingText}
                              onChange={(e) => setEditingText(e.target.value)}
                              className="w-full rounded border border-indigo-500 bg-slate-900 p-1.5 text-xs text-white outline-none"
                            />
                            <div className="flex justify-end gap-1.5">
                              <button
                                onClick={() => setEditingSegmentId(null)}
                                className="px-2 py-0.5 rounded text-[10px] text-slate-400 hover:bg-slate-800"
                              >
                                Cancel
                              </button>
                              <button
                                onClick={() => handleSaveSegmentEdit(seg.id)}
                                className="px-2 py-0.5 rounded text-[10px] bg-indigo-600 text-white font-medium"
                              >
                                Save
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p
                            onClick={() => handleSeek(seg.start_time)}
                            className="text-slate-300 leading-relaxed cursor-pointer"
                          >
                            {seg.text}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Full Video Slicer Modal (Custom Duration Selection) */}
      {showFullVideoSlicerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-3xl border border-slate-800 bg-slate-900 p-6 sm:p-7 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                  <Scissors className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-white">Full Video Slicer Series</h3>
                  <p className="text-xs text-slate-400">Select clip duration — chops entire video into sequential parts</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowFullVideoSlicerModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:text-white hover:bg-slate-800"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-2">
                  Select Target Duration per Clip (Seconds)
                </label>
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  {[30, 45, 60, 90, 120].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setChunkDuration(sec)}
                      className={`px-3 py-1.5 rounded-xl font-bold transition text-xs ${
                        chunkDuration === sec
                          ? "bg-cyan-600 text-white shadow-lg shadow-cyan-600/30"
                          : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                      }`}
                    >
                      {sec}s per clip
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    min="15"
                    max="300"
                    step="5"
                    value={chunkDuration}
                    onChange={(e) => setChunkDuration(Math.max(15, Number(e.target.value)))}
                    className="w-28 rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-white font-mono font-bold text-center outline-none focus:border-cyan-500"
                  />
                  <span className="text-slate-400">Custom seconds per video part</span>
                </div>
              </div>

              {/* Live Parts Breakdown Preview */}
              <div className="p-4 rounded-2xl border border-cyan-500/30 bg-cyan-950/20 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
                  <span>Total Video Duration:</span>
                  <span className="text-white font-mono font-bold">{Math.round(project?.duration_seconds || 0)}s</span>
                </div>
                <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
                  <span>Estimated Consecutive Parts:</span>
                  <span className="text-cyan-400 font-mono font-bold text-sm">
                    ~{Math.max(1, Math.ceil((project?.duration_seconds || 60) / chunkDuration))} Parts
                  </span>
                </div>
                <p className="text-[11px] text-cyan-200/80 pt-1.5 border-t border-cyan-500/20 leading-relaxed">
                  ⚡ Covers 100% of video from 0:00 to the end. Intelligently aligns chunk boundaries to natural sentence terminals (. ? ! ।) or speech pauses near {chunkDuration}s so words are never cut off mid-thought.
                </p>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowFullVideoSlicerModal(false)}
                  className="px-4 py-2 rounded-xl text-slate-400 hover:bg-slate-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleDetectClips("sequential_60s", chunkDuration)}
                  disabled={detecting}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white font-bold shadow-lg transition flex items-center gap-2 disabled:opacity-50"
                >
                  <Scissors className="h-4 w-4" />
                  <span>
                    {detecting ? "Slicing Entire Video..." : `✂️ Slice Video into ~${chunkDuration}s Parts`}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Custom Clip Modal */}
      {showCustomClipModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-3xl border border-slate-800 bg-slate-900 p-6 sm:p-7 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-pink-500/20 border border-pink-500/30 flex items-center justify-center text-pink-400">
                  <Scissors className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-white">Create Custom Highlight Clip</h3>
                  <p className="text-xs text-slate-400">Choose exact start and end seconds — auto-captions will slice and sync automatically</p>
                </div>
              </div>
              <button
                onClick={() => setShowCustomClipModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:text-white hover:bg-slate-800"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateCustomClip} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Clip Title</label>
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="e.g. The Moment Everything Changed"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-white outline-none focus:border-indigo-500"
                />
              </div>

              {/* Boundary Inputs */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-slate-300 font-semibold">Start Time (sec)</label>
                    <button
                      type="button"
                      onClick={() => {
                        if (videoRef.current) {
                          setCustomStart(Math.round(videoRef.current.currentTime * 10) / 10);
                        }
                      }}
                      className="text-[10px] text-indigo-400 hover:underline font-mono"
                    >
                      📍 Current ({videoRef.current?.currentTime ? videoRef.current.currentTime.toFixed(1) : "0.0"}s)
                    </button>
                  </div>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max={project?.duration_seconds || 9999}
                    value={customStart}
                    onChange={(e) => setCustomStart(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-white outline-none focus:border-indigo-500 font-mono"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-slate-300 font-semibold">End Time (sec)</label>
                    <button
                      type="button"
                      onClick={() => {
                        if (videoRef.current) {
                          setCustomEnd(Math.round(videoRef.current.currentTime * 10) / 10);
                        }
                      }}
                      className="text-[10px] text-indigo-400 hover:underline font-mono"
                    >
                      📍 Current ({videoRef.current?.currentTime ? videoRef.current.currentTime.toFixed(1) : "0.0"}s)
                    </button>
                  </div>
                  <input
                    type="number"
                    step="0.1"
                    min="1"
                    max={project?.duration_seconds || 9999}
                    value={customEnd}
                    onChange={(e) => setCustomEnd(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-white outline-none focus:border-indigo-500 font-mono"
                  />
                </div>
              </div>

              {/* Duration Indicator */}
              {(() => {
                const duration = Math.max(0, customEnd - customStart);
                const isShortsSweetSpot = duration >= 15 && duration <= 60;
                return (
                  <div className={`p-2.5 rounded-xl border flex items-center justify-between ${
                    isShortsSweetSpot
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                      : "bg-amber-500/10 border-amber-500/30 text-amber-300"
                  }`}>
                    <span className="font-semibold flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5" />
                      <span>Duration: {duration.toFixed(1)} seconds</span>
                    </span>
                    <span className="text-[11px] font-bold">
                      {isShortsSweetSpot ? "✅ Perfect for YouTube Shorts / Reels" : "⚠️ Shorts sweet-spot is 15-60s"}
                    </span>
                  </div>
                );
              })()}

              {/* Framing Mode Selection */}
              <div>
                <label className="block text-slate-300 font-semibold mb-1.5">Vertical Framing Mode (9:16)</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: "center", label: "Center Crop" },
                    { id: "face_track", label: "Face Tracking" },
                    { id: "blur_fill", label: "Blurred Fill" },
                    { id: "split_screen", label: "👥 2-Speaker Split" }
                  ].map((fm) => (
                    <button
                      key={fm.id}
                      type="button"
                      onClick={() => setCustomFraming(fm.id)}
                      className={`p-2 rounded-xl text-center font-medium border transition ${
                        customFraming === fm.id
                          ? "bg-indigo-600 border-indigo-500 text-white font-bold shadow"
                          : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
                      }`}
                    >
                      {fm.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Sliced Captions Preview */}
              {(() => {
                const matching = segments.filter(
                  (s) => s.end_time >= customStart && s.start_time <= customEnd
                );
                return (
                  <div className="p-3 rounded-xl border border-slate-800 bg-slate-950/70 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                        <Captions className="h-3.5 w-3.5 text-pink-400" />
                        <span>Auto-Synchronized Captions</span>
                      </span>
                      <span className="text-pink-400 font-mono">{matching.length} speech segments found</span>
                    </div>
                    {matching.length > 0 ? (
                      <p className="text-slate-400 line-clamp-2 text-[11px] italic">
                        &ldquo;{matching[0]?.text}&rdquo; ... &ldquo;{matching[matching.length - 1]?.text}&rdquo;
                      </p>
                    ) : (
                      <p className="text-slate-500 text-[11px]">
                        No speech segments found in this exact time slice (captions can still be created in editor).
                      </p>
                    )}
                  </div>
                );
              })()}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCustomClipModal(false)}
                  className="px-4 py-2 rounded-xl text-slate-400 hover:bg-slate-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingCustomClip}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-pink-600 to-indigo-600 font-bold text-white hover:from-pink-500 hover:to-indigo-500 transition shadow-lg disabled:opacity-50 flex items-center gap-2"
                >
                  {creatingCustomClip ? (
                    <>
                      <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                      <span>Slicing & Syncing...</span>
                    </>
                  ) : (
                    <>
                      <Scissors className="h-3.5 w-3.5" />
                      <span>Create Clip & Open Editor</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
