"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import DashboardLayout from "../../../components/DashboardLayout";
import api from "../../../lib/api";
import {
  Film,
  Sparkles,
  Play,
  Download,
  Trash2,
  Clock,
  Sliders,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Search,
  Filter,
  ArrowRight,
  Plus,
  Layers,
  Video,
  FileVideo,
  LayoutGrid,
  ThumbsUp,
  ThumbsDown,
  ChevronLeft,
  ChevronRight,
  Check,
  Scissors,
  CircleDashed
} from "lucide-react";

interface ClipItem {
  id: string;
  project_id: string;
  project_title?: string;
  title: string;
  start_time: number;
  end_time: number;
  duration: number;
  viral_score: number;
  score_breakdown?: any;
  review_status?: string;
  reaction_text?: string;
  is_published?: boolean | number;
  is_scheduled?: boolean | number;
  aspect_ratio: string;
  framing_mode: string;
  face_center_x?: number;
  face_center_y?: number;
  smart_caption_y?: number;
  last_edit_position?: number;
  face_keyframes?: any[];
  caption_style?: any;
  status: string;
  rendered_file_path?: string;
  rendered_file_size?: number;
  render_progress?: number;
  updated_at: string;
}

export default function ClipStudioPage() {
  const router = useRouter();
  const [clips, setClips] = useState<ClipItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "posted" | "edited" | "untouched" | "rendering">("all");
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadQuality, setDownloadQuality] = useState<string>("1080p");
  const [enhanceQuality, setEnhanceQuality] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<"grid" | "swipe">("grid");
  const [swipeIndex, setSwipeIndex] = useState<number>(0);
  const [swipeTitleDraft, setSwipeTitleDraft] = useState<string>("");
  const [savingReview, setSavingReview] = useState<boolean>(false);

  const fetchClips = async () => {
    try {
      setLoading(true);
      const res = await api.get("/clips/all/user-clips");
      setClips(res.data);
    } catch (err) {
      console.error("Failed to load user clips", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClips();
  }, []);

  const handleDeleteClip = async (clipId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Are you sure you want to delete this clip and its draft work?")) return;
    try {
      await api.delete(`/clips/clip/${clipId}`);
      setClips((prev) => prev.filter((c) => c.id !== clipId));
    } catch (err) {
      alert("Failed to delete clip");
    }
  };

  const handleDownloadMp4 = async (clip: ClipItem, e: React.MouseEvent) => {
    e.stopPropagation();
    setDownloadingId(clip.id);
    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("clipforge_token") || "" : "";
      const safeTitle = (clip.title || "clip").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "_") || "clip";
      const params = new URLSearchParams({
        quality: downloadQuality,
        enhance: enhanceQuality ? "1" : "0",
        start: String(clip.start_time ?? 0),
        end: String(clip.end_time ?? 30),
      });
      if (token) params.set("token", token);
      const a = document.createElement("a");
      a.href = `/api/render/${encodeURIComponent(clip.id)}/download?${params.toString()}`;
      a.download = `${safeTitle}_${downloadQuality}${enhanceQuality ? "_enhanced" : ""}.mp4`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err: any) {
      alert("Download failed: " + (err?.message || "Unknown error"));
    } finally {
      setTimeout(() => setDownloadingId(null), 1500);
    }
  };

  const projectOptions = Array.from(
    new Map(
      clips.map((c) => [c.project_id, c.project_title || "Untitled Video"])
    ).entries()
  ).map(([id, title]) => ({ id, title }));

  const getClipWorkflowStage = (c: ClipItem): "posted" | "edited" | "untouched" | "rendering" => {
    if (c.status === "rendering" || c.status === "queued") return "rendering";
    if (Boolean(c.is_published)) return "posted";
    if (
      c.status === "ready" ||
      c.status === "editing" ||
      (c.last_edit_position || 0) > 0 ||
      (c.face_keyframes?.length || 0) > 0 ||
      c.review_status === "approved"
    ) {
      return "edited";
    }
    return "untouched";
  };

  const filteredClips = clips.filter((c) => {
    const matchesSearch =
      c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.project_title && c.project_title.toLowerCase().includes(searchQuery.toLowerCase()));

    if (!matchesSearch) return false;
    if (projectFilter !== "all" && c.project_id !== projectFilter) return false;
    if (statusFilter === "all") return true;
    return getClipWorkflowStage(c) === statusFilter;
  });

  const formatSecs = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  };

  const activeSwipeClip = filteredClips[swipeIndex] || null;

  useEffect(() => {
    if (activeSwipeClip) {
      setSwipeTitleDraft(activeSwipeClip.title || "");
    }
  }, [activeSwipeClip?.id]);

  useEffect(() => {
    if (viewMode !== "swipe") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "j" || e.key === "J" || e.key === "ArrowRight") {
        setSwipeIndex((i) => Math.min(filteredClips.length - 1, i + 1));
      } else if (e.key === "k" || e.key === "K" || e.key === "ArrowLeft") {
        setSwipeIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [viewMode, filteredClips.length]);

  const handleReviewClip = async (
    clipId: string,
    review_status: "approved" | "rejected" | "pending",
    titleOverride?: string
  ) => {
    setSavingReview(true);
    try {
      const payload: any = { review_status };
      if (titleOverride !== undefined) payload.title = titleOverride;
      await api.patch(`/clips/clip/${clipId}/review`, payload);
      setClips((prev) =>
        prev.map((c) =>
          c.id === clipId
            ? { ...c, review_status, title: titleOverride !== undefined ? titleOverride : c.title }
            : c
        )
      );
      if (viewMode === "swipe" && swipeIndex < filteredClips.length - 1) {
        setSwipeIndex((i) => i + 1);
      }
    } catch (err: any) {
      alert(err?.response?.data?.detail || "Failed to update clip review");
    } finally {
      setSavingReview(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-7xl mx-auto pb-12">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-400">
                <Film className="h-5 w-5" />
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-white">Clip Studio Hub</h1>
              <span className="rounded-full bg-indigo-900/40 border border-indigo-700/50 px-2.5 py-0.5 text-xs font-semibold text-indigo-300">
                Auto-Saved Sessions
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-400">
              All your ongoing short-form clips, manual camera tracking keyframes, and drafts saved exactly where you left off.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={fetchClips}
              className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
            <Link
              href="/dashboard/projects"
              className="flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-indigo-600/20 transition"
            >
              <Plus className="h-4 w-4" />
              New Clip from Projects
            </Link>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="rounded-xl border border-slate-800/80 bg-slate-900/60 p-4 backdrop-blur">
            <p className="text-xs font-medium text-slate-400">Total Clips In Studio</p>
            <p className="text-2xl font-bold text-white mt-1">{clips.length}</p>
            <span className="text-[11px] text-slate-500">Across all video projects</span>
          </div>
          <div className="rounded-xl border border-amber-900/30 bg-amber-950/10 p-4 backdrop-blur">
            <p className="text-xs font-medium text-amber-400">In Progress / Drafts</p>
            <p className="text-2xl font-bold text-amber-200 mt-1">
              {clips.filter((c) => c.status === "draft" || c.status === "editing").length}
            </p>
            <span className="text-[11px] text-amber-500/80">Resume anytime from exact second</span>
          </div>
          <div className="rounded-xl border border-emerald-900/30 bg-emerald-950/10 p-4 backdrop-blur">
            <p className="text-xs font-medium text-emerald-400">Ready to Download</p>
            <p className="text-2xl font-bold text-emerald-200 mt-1">
              {clips.filter((c) => c.status === "ready").length}
            </p>
            <span className="text-[11px] text-emerald-500/80">Rendered with stereo AAC sound</span>
          </div>
          <div className="rounded-xl border border-indigo-900/30 bg-indigo-950/10 p-4 backdrop-blur">
            <p className="text-xs font-medium text-indigo-400">Camera Pan Keyframes</p>
            <p className="text-2xl font-bold text-indigo-200 mt-1">
              {clips.reduce((acc, c) => acc + (c.face_keyframes?.length || 0), 0)}
            </p>
            <span className="text-[11px] text-indigo-500/80">Active speaker switch points</span>
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-900/80 p-3 rounded-xl border border-slate-800">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
              <input
                type="text"
                placeholder="Search clips or projects..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <select
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs font-medium text-slate-200 outline-none focus:border-indigo-500 cursor-pointer max-w-[220px]"
              title="Filter by Source Video"
            >
              <option value="all">All Source Videos ({projectOptions.length})</option>
              {projectOptions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
            {(
              [
                { id: "all", label: "All Clips" },
                { id: "posted", label: "✓ Posted" },
                { id: "edited", label: "✂ Edited (Not Posted)" },
                { id: "untouched", label: "○ Not Started" },
                { id: "rendering", label: "Rendering" }
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition whitespace-nowrap ${
                  statusFilter === tab.id
                    ? "bg-indigo-600 text-white shadow"
                    : "bg-slate-950 text-slate-400 hover:text-white border border-slate-800"
                }`}
              >
                {tab.label}
              </button>
            ))}
            <select
              value={downloadQuality}
              onChange={(e) => setDownloadQuality(e.target.value)}
              className="rounded-lg border border-emerald-500/40 bg-slate-950 px-2.5 py-1.5 text-xs font-bold text-emerald-300 outline-none cursor-pointer"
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
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                enhanceQuality
                  ? "border-amber-500/40 bg-amber-500/20 text-amber-300"
                  : "border-slate-800 bg-slate-950 text-slate-400 hover:text-white"
              }`}
              title="AI HD Quality Enhancement"
            >
              ✨ Enhance {enhanceQuality ? "ON" : "OFF"}
            </button>
            <div className="flex items-center rounded-lg border border-slate-800 bg-slate-950 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  viewMode === "grid" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Grid
              </button>
              <button
                type="button"
                onClick={() => {
                  setSwipeIndex(0);
                  setViewMode("swipe");
                }}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  viewMode === "swipe" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Swipe Review
              </button>
            </div>
          </div>
        </div>

        {/* Clips Grid or Swipe Review Feed */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-400">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent" />
            <p className="mt-3 text-sm">Loading your Clip Studio projects...</p>
          </div>
        ) : filteredClips.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/30 py-20 text-center">
            <Film className="h-12 w-12 text-slate-600 mb-3" />
            <h3 className="text-base font-semibold text-slate-200">No clips found in studio</h3>
            <p className="text-xs text-slate-400 max-w-sm mt-1">
              Select any project to generate AI viral clips or create custom trimmed clips with CapCut editing tools.
            </p>
            <Link
              href="/dashboard/projects"
              className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 transition"
            >
              Go to Projects
            </Link>
          </div>
        ) : viewMode === "swipe" && activeSwipeClip ? (
          <div className="max-w-3xl mx-auto rounded-2xl border border-slate-800 bg-slate-900/90 p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>
                Swipe Review Feed &bull; Clip <strong className="text-white">{swipeIndex + 1}</strong> of{" "}
                <strong className="text-white">{filteredClips.length}</strong> (Use J / K or arrows)
              </span>
              <div className="flex items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                    activeSwipeClip.review_status === "approved"
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                      : activeSwipeClip.review_status === "rejected"
                      ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                      : "bg-slate-800 text-slate-300"
                  }`}
                >
                  {activeSwipeClip.review_status || "pending"}
                </span>
                <button
                  type="button"
                  onClick={() => setSwipeIndex((i) => Math.max(0, i - 1))}
                  disabled={swipeIndex === 0}
                  className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:bg-slate-800 disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSwipeIndex((i) => Math.min(filteredClips.length - 1, i + 1))}
                  disabled={swipeIndex >= filteredClips.length - 1}
                  className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:bg-slate-800 disabled:opacity-40"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[11px] font-semibold text-slate-400 block">
                Inline Title Edit ({activeSwipeClip.project_title || "Project Clip"})
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={swipeTitleDraft}
                  onChange={(e) => setSwipeTitleDraft(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-semibold text-white focus:border-indigo-500 outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    handleReviewClip(
                      activeSwipeClip.id,
                      (activeSwipeClip.review_status as any) || "pending",
                      swipeTitleDraft
                    )
                  }
                  disabled={savingReview}
                  className="inline-flex items-center gap-1 rounded-xl border border-indigo-500/40 bg-indigo-600/20 px-3 py-2 text-xs font-bold text-indigo-300 hover:bg-indigo-600/30"
                >
                  <Check className="h-3.5 w-3.5" />
                  Save Title
                </button>
              </div>
              {activeSwipeClip.reaction_text && (
                <div className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-1.5">
                  On-screen Reaction Overlay: <strong>{activeSwipeClip.reaction_text}</strong>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-lg bg-indigo-900/60 border border-indigo-600/40 px-2.5 py-1 font-bold text-indigo-200">
                ★ {activeSwipeClip.viral_score} Viral Score
              </span>
              <span className="rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-1 text-slate-300">
                Duration: {formatSecs(activeSwipeClip.duration)}
              </span>
              {activeSwipeClip.score_breakdown?.nine_dimensions &&
                Object.entries(activeSwipeClip.score_breakdown.nine_dimensions).map(([k, v]: any) => (
                  <span
                    key={k}
                    className="rounded-md bg-slate-950 border border-slate-800 px-2 py-0.5 text-[11px] text-slate-300 capitalize"
                  >
                    {k}: <strong className="text-indigo-300">{v}</strong>
                  </span>
                ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={savingReview}
                  onClick={() => handleReviewClip(activeSwipeClip.id, "rejected", swipeTitleDraft)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/25 px-4 py-2 text-xs font-bold text-rose-300 transition"
                >
                  <ThumbsDown className="h-4 w-4" />
                  Reject
                </button>
                <button
                  type="button"
                  disabled={savingReview}
                  onClick={() => handleReviewClip(activeSwipeClip.id, "approved", swipeTitleDraft)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white transition"
                >
                  <ThumbsUp className="h-4 w-4" />
                  Approve &amp; Next
                </button>
              </div>
              <button
                type="button"
                onClick={() => router.push(`/dashboard/editor/${activeSwipeClip.id}`)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-bold text-white transition"
              >
                Open in Full Editor <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredClips.map((clip) => {
              const resumeSec = clip.last_edit_position || 0;
              const hasKeyframes = clip.face_keyframes && clip.face_keyframes.length > 0;
              const isReady = clip.status === "ready";
              const stage = getClipWorkflowStage(clip);

              return (
                <div
                  key={clip.id}
                  onClick={() => router.push(`/dashboard/editor/${clip.id}`)}
                  className="group relative flex flex-col justify-between overflow-hidden rounded-xl border border-slate-800 bg-slate-900/90 hover:border-indigo-500/50 hover:bg-slate-900 transition-all duration-200 cursor-pointer shadow-lg hover:shadow-indigo-500/10"
                >
                  {/* Card Header & Preview Banner */}
                  <div className="relative aspect-video w-full bg-slate-950 overflow-hidden border-b border-slate-800/80">
                    <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-t from-slate-950 via-slate-900/50 to-transparent">
                      <div className="flex flex-col items-center gap-1.5">
                        <div className="h-10 w-10 rounded-full bg-indigo-600/80 flex items-center justify-center text-white shadow-md group-hover:scale-110 group-hover:bg-indigo-500 transition">
                          <Play className="h-5 w-5 ml-0.5" />
                        </div>
                        <span className="text-[11px] font-medium text-slate-300">
                          {resumeSec > 0 ? `Resume at ${resumeSec.toFixed(1)}s` : "Open in Editor"}
                        </span>
                      </div>
                    </div>

                    {/* Top status chips */}
                    <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
                      <span className="rounded bg-black/60 backdrop-blur px-2 py-0.5 text-[10px] font-semibold text-slate-300 border border-white/10">
                        {clip.aspect_ratio || "9:16"}
                      </span>
                      {stage === "posted" ? (
                        <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                          <CheckCircle2 className="h-3 w-3" />
                          Posted
                        </span>
                      ) : stage === "edited" ? (
                        <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/40">
                          <Scissors className="h-3 w-3" />
                          Edited &bull; Not Posted
                        </span>
                      ) : stage === "rendering" ? (
                        <span className="rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-blue-500/20 text-blue-400 border border-blue-500/30 animate-pulse">
                          Rendering...
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-slate-800/90 text-slate-300 border border-slate-700">
                          <CircleDashed className="h-3 w-3" />
                          Not Started
                        </span>
                      )}
                    </div>

                    {/* Bottom duration & score */}
                    <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-[11px] font-mono">
                      <span className="rounded bg-black/70 px-1.5 py-0.5 text-white/90">
                        {formatSecs(clip.duration)}
                      </span>
                      <span className="rounded bg-indigo-900/80 border border-indigo-700/60 px-1.5 py-0.5 text-indigo-300 font-sans font-semibold">
                        ★ {clip.viral_score} Viral
                      </span>
                    </div>
                  </div>

                  {/* Card Content Body */}
                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <div>
                      <p className="text-[11px] font-medium text-indigo-400 truncate">
                        {clip.project_title || "Project Clip"}
                      </p>
                      <h3 className="text-sm font-semibold text-white line-clamp-1 mt-0.5 group-hover:text-indigo-300 transition">
                        {clip.title}
                      </h3>

                      {/* Editing Badges & Session Info */}
                      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[10px]">
                        {resumeSec > 0 && (
                          <span className="rounded-md bg-indigo-950/80 border border-indigo-700/50 px-2 py-0.5 text-indigo-300 flex items-center gap-1">
                            <Clock className="h-2.5 w-2.5 text-indigo-400" />
                            Session: {resumeSec.toFixed(1)}s
                          </span>
                        )}
                        {hasKeyframes && (
                          <span className="rounded-md bg-purple-950/80 border border-purple-700/50 px-2 py-0.5 text-purple-300 flex items-center gap-1">
                            <Sliders className="h-2.5 w-2.5 text-purple-400" />
                            {clip.face_keyframes?.length} Pan Keyframes
                          </span>
                        )}
                        {clip.caption_style?.preset && (
                          <span className="rounded-md bg-slate-800 border border-slate-700 px-2 py-0.5 text-slate-300 capitalize">
                            {clip.caption_style.preset.replace("_", " ")} Style
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Action Bar */}
                    <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {isReady ? (
                          <button
                            onClick={(e) => handleDownloadMp4(clip, e)}
                            disabled={downloadingId === clip.id}
                            className="flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white transition shadow shadow-emerald-900/30"
                          >
                            <Download className="h-3 w-3" />
                            {downloadingId === clip.id ? "Downloading..." : "Download MP4"}
                          </button>
                        ) : (
                          <span className="text-xs font-semibold text-indigo-400 flex items-center gap-1 group-hover:translate-x-0.5 transition">
                            Resume Editing <ArrowRight className="h-3 w-3" />
                          </span>
                        )}
                      </div>

                      <button
                        onClick={(e) => handleDeleteClip(clip.id, e)}
                        title="Delete clip"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-950/40 hover:text-rose-400 transition"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
