"use client";

import React, { useEffect, useMemo, useState } from "react";
import DashboardLayout from "../../../components/DashboardLayout";
import api from "../../../lib/api";
import {
  Layers,
  Download,
  CheckSquare,
  Square,
  FileArchive,
  Filter,
  Search,
  Sliders,
  Sparkles,
  X,
  Play,
  Film,
  CheckCircle2,
  Loader2,
  Upload,
  Volume2,
  Languages,
} from "lucide-react";

const SIGNATURE_PRESETS = [
  { id: "submagic", label: "🔮 Submagic Glow", primary: "#FFFFFF", highlight: "#F43F5E", outline: "#881337", font: "Montserrat" },
  { id: "hormozi", label: "🔥 Hormozi Pop", primary: "#FFFFFF", highlight: "#FACC15", outline: "#000000", font: "Impact" },
  { id: "mrbeast", label: "⚡ MrBeast Kinetic", primary: "#00F0FF", highlight: "#FFE600", outline: "#000000", font: "Arial Black" },
  { id: "golden_luxury", label: "👑 Golden Luxury", primary: "#FEF3C7", highlight: "#F59E0B", outline: "#451A03", font: "Playfair Display" },
  { id: "desi_creator", label: "🇮🇳 Desi Social", primary: "#FFFFFF", highlight: "#F59E0B", outline: "#000000", font: "Nirmala UI" },
  { id: "neon", label: "🌈 Neon Glow", primary: "#00FFFF", highlight: "#FFFF00", outline: "#000000", font: "Montserrat" },
  { id: "red_alert", label: "🚨 Red Alert", primary: "#FFFFFF", highlight: "#EF4444", outline: "#000000", font: "Impact" },
  { id: "ali_abdaal", label: "☕ Ali Abdaal", primary: "#FFFFFF", highlight: "#E2E8F0", outline: "#0F172A", font: "Playfair Display" },
  { id: "glitch_rebel", label: "💥 Cyber Glitch", primary: "#E0E7FF", highlight: "#EC4899", outline: "#1E1B4B", font: "Montserrat" },
  { id: "minimal", label: "📄 Clean Reveal", primary: "#F8FAFC", highlight: "#818CF8", outline: "#0F172A", font: "Inter" },
];

const DISPLAY_MODES = [
  { id: "karaoke", title: "🎤 Word Karaoke", desc: "Illuminates active spoken words" },
  { id: "single_word", title: "🔥 1-Word Pop", desc: "1 punchy word at a time" },
  { id: "chunks", title: "⚡ 2-3 Word Chunks", desc: "Fast-reading Hormozi blocks" },
  { id: "sentence", title: "📜 Clean Sentence", desc: "Full line subtitle display" },
];

const QUALITY_OPTIONS = [
  { id: "720p", label: "720p HD", desc: "Fast export, compact ZIP" },
  { id: "1080p", label: "1080p Full HD", desc: "Recommended for Reels & Shorts" },
  { id: "1440p", label: "1440p 2K", desc: "High clarity" },
  { id: "4k", label: "4K Ultra HD", desc: "Maximum resolution" },
];

export default function BatchExportPage() {
  const [projects, setProjects] = useState<any[]>([]);
  const [clips, setClips] = useState<any[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [exportProgress, setExportProgress] = useState<{ pct: number; completed: number; total: number }>({
    pct: 0,
    completed: 0,
    total: 0,
  });
  const [downloadingSingleId, setDownloadingSingleId] = useState<string | null>(null);

  // Filters
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [ratioFilter, setRatioFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Batch Edit + Quality Modal State
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [previewClipId, setPreviewClipId] = useState<string>("");
  const [applyTemplate, setApplyTemplate] = useState<boolean>(true);

  // Aspect Ratio & Framing Mode
  const [templateRatio, setTemplateRatio] = useState<string>("9:16");
  const [framingMode, setFramingMode] = useState<string>("center");

  // Subtitle Customizer
  const [burnSubtitles, setBurnSubtitles] = useState<boolean>(true);
  const [scriptMode, setScriptMode] = useState<"devanagari" | "hinglish">("devanagari");
  const [displayMode, setDisplayMode] = useState<string>("karaoke");
  const [presetId, setPresetId] = useState<string>("hormozi");

  // AI Viral Production Suite
  const [autoBroll, setAutoBroll] = useState<boolean>(false);
  const [stickerPopups, setStickerPopups] = useState<boolean>(false);
  const [sfxEnabled, setSfxEnabled] = useState<boolean>(false);
  const [sfxVolume, setSfxVolume] = useState<number>(60);
  const [smartPlacement, setSmartPlacement] = useState<boolean>(true);
  const [autoEmojis, setAutoEmojis] = useState<boolean>(true);

  // Typography & Placement
  const [fontName, setFontName] = useState<string>("Impact");
  const [uploadedFontName, setUploadedFontName] = useState<string>("");
  const [fontSize, setFontSize] = useState<number>(22);
  const [yOffsetPercent, setYOffsetPercent] = useState<number>(74);
  const [horizontalAlign, setHorizontalAlign] = useState<"left" | "center" | "right">("center");
  const [showBox, setShowBox] = useState<boolean>(false);

  // Colors
  const [primaryColor, setPrimaryColor] = useState<string>("#FFFFFF");
  const [highlightColor, setHighlightColor] = useState<string>("#FACC15");
  const [outlineColor, setOutlineColor] = useState<string>("#000000");

  // Audio & Motion
  const [normalizeAudio, setNormalizeAudio] = useState<boolean>(true);
  const [trimSilence, setTrimSilence] = useState<boolean>(false);
  const [videoFilter, setVideoFilter] = useState<string>("none");
  const [cameraAnimation, setCameraAnimation] = useState<string>("none");
  const [progressBar, setProgressBar] = useState<boolean>(true);
  const [progressBarColor, setProgressBarColor] = useState<string>("#EC4899");
  const [topHookBanner, setTopHookBanner] = useState<string>("");

  // Quality (Default 4K Ultra HD)
  const [exportQuality, setExportQuality] = useState<string>("4k");
  const [enhanceVideo, setEnhanceVideo] = useState<boolean>(true);
  const [exportError, setExportError] = useState<string | null>(null);
  const [forceSourcePreview, setForceSourcePreview] = useState<boolean>(false);

  useEffect(() => {
    async function loadAllClipsFast() {
      try {
        const [projRes, clipsRes] = await Promise.all([
          api.get("/projects?limit=50").catch(() => ({ data: { items: [] } })),
          api.get("/clips/all/user-clips").catch(() => ({ data: [] })),
        ]);
        const allProjects = projRes.data?.items || [];
        setProjects(allProjects);
        const flat = (clipsRes.data || []).map((c: any) => ({
          ...c,
          project_title: c.project_title || "Untitled Project",
          clip_type: c.clip_type || "viral_hook",
        }));
        setClips(flat);
        setSelectedIds(flat.filter((c: any) => c.status === "ready").map((c: any) => c.id));
      } catch (e) {
        console.error("Failed to load clips for batch export", e);
      } finally {
        setLoading(false);
      }
    }
    loadAllClipsFast();
  }, []);

  const availableTypes = useMemo(() => {
    const set = new Set<string>();
    clips.forEach((c) => {
      if (c.clip_type) set.add(c.clip_type);
    });
    return Array.from(set);
  }, [clips]);

  const filteredClips = useMemo(() => {
    return clips.filter((c) => {
      if (projectFilter !== "all" && c.project_id !== projectFilter) return false;
      if (typeFilter !== "all" && (c.clip_type || "viral_hook") !== typeFilter) return false;
      if (ratioFilter !== "all" && c.aspect_ratio !== ratioFilter) return false;
      if (statusFilter === "ready" && c.status !== "ready") return false;
      if (statusFilter === "draft" && c.status === "ready") return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (
          !(c.title || "").toLowerCase().includes(q) &&
          !(c.project_title || "").toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [clips, projectFilter, typeFilter, ratioFilter, statusFilter, searchQuery]);

  const selectedClips = useMemo(
    () => clips.filter((c) => selectedIds.includes(c.id)),
    [clips, selectedIds]
  );

  const previewClip = useMemo(() => {
    return (
      selectedClips.find((c) => c.id === previewClipId) ||
      selectedClips[0] ||
      filteredClips[0] ||
      null
    );
  }, [selectedClips, previewClipId, filteredClips]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const allFilteredSelected =
    filteredClips.length > 0 && filteredClips.every((c) => selectedIds.includes(c.id));

  const handleSelectAllFiltered = () => {
    const filteredIds = filteredClips.map((c) => c.id);
    if (allFilteredSelected) {
      setSelectedIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  const handleOpenExportModal = () => {
    if (selectedIds.length === 0) {
      alert("Please select at least one clip to export.");
      return;
    }
    setExportError(null);
    if (!previewClipId && selectedClips[0]) {
      setPreviewClipId(selectedClips[0].id);
    }
    setExportModalOpen(true);
  };

  const handlePresetChange = (id: string) => {
    setPresetId(id);
    const p = SIGNATURE_PRESETS.find((x) => x.id === id);
    if (p) {
      setPrimaryColor(p.primary);
      setHighlightColor(p.highlight);
      setOutlineColor(p.outline);
      setFontName(p.font);
    }
  };

  const handleAiSmartPlacement = () => {
    setSmartPlacement(true);
    setYOffsetPercent(framingMode === "split_screen" ? 50 : 74);
    setHorizontalAlign("center");
  };

  const handleFontUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const cleanName = file.name.replace(/\.(ttf|otf)$/i, "");
    setUploadedFontName(file.name);
    setFontName(cleanName);
  };

  const handleBatchDownloadZip = async () => {
    if (selectedIds.length === 0) return;
    setDownloading(true);
    setExportError(null);
    setExportProgress({ pct: 5, completed: 0, total: selectedIds.length });

    try {
      const payload: any = {
        clip_ids: selectedIds,
        quality: exportQuality,
        enhance: enhanceVideo,
        apply_template: applyTemplate,
      };

      if (applyTemplate) {
        if (templateRatio !== "keep") {
          payload.aspect_ratio = templateRatio;
        }
        payload.framing_mode = framingMode;
        payload.burn_subtitles = burnSubtitles;
        payload.caption_style = {
          preset: presetId,
          display_mode: displayMode,
          animation_style: displayMode,
          script_mode: scriptMode,
          font_name: fontName,
          font_size: fontSize,
          y_offset_percent: yOffsetPercent,
          horizontal_align: horizontalAlign,
          show_box: showBox,
          primary_color: primaryColor,
          highlight_color: highlightColor,
          outline_color: outlineColor,
          smart_caption_placement: smartPlacement,
          enable_broll: autoBroll,
          enable_stickers: stickerPopups,
          enable_sfx: sfxEnabled,
          sfx_volume: sfxVolume / 100.0,
          auto_emojis: autoEmojis,
          video_filter: videoFilter,
          camera_animation: cameraAnimation,
          progress_bar: progressBar,
          progress_bar_color: progressBarColor,
          top_hook_banner: topHookBanner.trim() || undefined,
          normalize_audio: normalizeAudio,
          trim_silence: trimSilence,
        };
      }

      // 1. Start async batch job (never times out)
      const startRes = await api.post("/render/batch-export/start", payload, { timeout: 30000 });
      const jobId = startRes.data?.job_id;
      if (!jobId) {
        throw new Error("Could not start batch export job.");
      }

      // 2. Poll job status until ready or failed
      let finished = false;
      while (!finished) {
        await new Promise((r) => setTimeout(r, 1500));
        const stRes = await api.get(`/render/batch-export/status/${jobId}`, { timeout: 15000 });
        const st = stRes.data;
        setExportProgress({
          pct: st.progress || 10,
          completed: st.completed || 0,
          total: st.total || selectedIds.length,
        });
        if (st.status === "ready") {
          finished = true;
          break;
        }
        if (st.status === "failed") {
          throw new Error(st.error || "Batch ZIP rendering failed.");
        }
      }

      // 3. Native browser direct download (zero blob memory limit!)
      const token =
        typeof window !== "undefined" ? localStorage.getItem("clipforge_token") || "" : "";
      const dlUrl = `/api/render/batch-export/download/${encodeURIComponent(jobId)}?token=${encodeURIComponent(token)}`;
      const link = document.createElement("a");
      link.href = dlUrl;
      link.setAttribute("download", `ClipForge_Batch_${exportQuality}_${new Date().toISOString().slice(0, 10)}.zip`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setExportModalOpen(false);
    } catch (e: any) {
      setExportError(
        e?.response?.data?.detail || e?.message || "Failed to build batch ZIP export. Please try again."
      );
    } finally {
      setDownloading(false);
    }
  };

  const handleDownloadSingle = async (
    clipId: string,
    clipTitle: string,
    startTime?: number,
    endTime?: number
  ) => {
    setDownloadingSingleId(clipId);
    try {
      const token =
        typeof window !== "undefined" ? localStorage.getItem("clipforge_token") || "" : "";
      const safeTitle =
        (clipTitle || "clip").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "_") || "clip";
      const params = new URLSearchParams({ quality: exportQuality, enhance: enhanceVideo ? "1" : "0" });
      if (typeof startTime === "number" && typeof endTime === "number" && endTime > startTime) {
        params.set("start", String(startTime));
        params.set("end", String(endTime));
      }
      if (token) params.set("token", token);
      const link = document.createElement("a");
      link.href = `/api/render/${encodeURIComponent(clipId)}/download?${params.toString()}`;
      link.download = `${safeTitle}_${exportQuality}.mp4`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (e: any) {
      alert("Download failed: " + (e?.message || "Unknown error"));
    } finally {
      setTimeout(() => setDownloadingSingleId(null), 1500);
    }
  };

  const previewStreamUrl = useMemo(() => {
    if (!previewClip) return null;
    if (!forceSourcePreview && previewClip.rendered_file_path && previewClip.user_id) {
      const fname = String(previewClip.rendered_file_path).split(/[\\/]/).pop();
      if (fname) {
        return `/storage/clips/${previewClip.user_id}/${encodeURIComponent(fname)}`;
      }
    }
    if (previewClip.source_video_path && previewClip.user_id) {
      const srcName = String(previewClip.source_video_path).split(/[\\/]/).pop();
      if (srcName) {
        const st = Math.max(0, Math.floor(previewClip.start_time || 0));
        const en = Math.max(st + 5, Math.ceil(previewClip.end_time || st + 30));
        return `/storage/uploads/${previewClip.user_id}/${encodeURIComponent(srcName)}#t=${st},${en}`;
      }
    }
    return null;
  }, [previewClip, forceSourcePreview]);

  const filterCss =
    videoFilter === "vibrant"
      ? "saturate(1.35) contrast(1.06)"
      : videoFilter === "cinematic"
      ? "contrast(1.12) saturate(0.9) sepia(0.12)"
      : videoFilter === "bw"
      ? "grayscale(1) contrast(1.1)"
      : "none";

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <h1 className="text-2xl font-extrabold text-white sm:text-3xl tracking-tight">
              Batch Export Studio
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Filter clips by project or type, edit 1 sample video with full Viral Suite &amp; Subtitles, choose quality, and download all as ZIP.
            </p>
          </div>

          <button
            onClick={handleOpenExportModal}
            disabled={selectedIds.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-pink-600 px-5 py-2.5 text-xs font-bold text-white shadow-md hover:from-indigo-500 hover:to-pink-500 transition disabled:opacity-50 cursor-pointer"
          >
            <FileArchive className="h-4 w-4" />
            <span>Edit &amp; Export {selectedIds.length} Clips (ZIP)</span>
          </button>
        </div>

        {/* Filters Bar */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-300">
            <Filter className="h-3.5 w-3.5 text-indigo-400" />
            <span>Filter Clips</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-[10px] uppercase tracking-wider text-slate-400 mb-1">
                Project
              </label>
              <select
                value={projectFilter}
                onChange={(e) => setProjectFilter(e.target.value)}
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
              >
                <option value="all">All Projects ({projects.length})</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] uppercase tracking-wider text-slate-400 mb-1">
                Clip Type
              </label>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
              >
                <option value="all">All Clip Types</option>
                {availableTypes.map((t) => (
                  <option key={t} value={t}>
                    {t.replace(/_/g, " ").replace(/\b\w/g, (m) => m.toUpperCase())}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] uppercase tracking-wider text-slate-400 mb-1">
                Aspect Ratio
              </label>
              <select
                value={ratioFilter}
                onChange={(e) => setRatioFilter(e.target.value)}
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
              >
                <option value="all">All Ratios</option>
                <option value="9:16">9:16 (Shorts)</option>
                <option value="1:1">1:1 (Square)</option>
                <option value="4:5">4:5 (Feed)</option>
                <option value="16:9">16:9 (Wide)</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] uppercase tracking-wider text-slate-400 mb-1">
                Render Status
              </label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
              >
                <option value="all">All Clips (Ready &amp; Draft)</option>
                <option value="ready">Rendered Ready Only</option>
                <option value="draft">Draft / Unrendered</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] uppercase tracking-wider text-slate-400 mb-1">
                Search Clip
              </label>
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search title..."
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 pl-8 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Clips List */}
        {loading ? (
          <div className="py-20 text-center text-slate-400 text-xs">
            Loading clips across your projects...
          </div>
        ) : filteredClips.length === 0 ? (
          <div className="py-20 text-center rounded-3xl border border-dashed border-slate-800 p-12 space-y-3 bg-slate-900/30">
            <Layers className="h-10 w-10 text-slate-600 mx-auto" />
            <h3 className="text-base font-bold text-white">No Matching Clips Found</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Adjust your project, clip type, or status filter to see clips for batch export.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800 text-xs">
              <button
                onClick={handleSelectAllFiltered}
                className="flex items-center gap-2 text-slate-300 font-semibold hover:text-white cursor-pointer"
              >
                {allFilteredSelected ? (
                  <CheckSquare className="h-4 w-4 text-indigo-400" />
                ) : (
                  <Square className="h-4 w-4 text-slate-500" />
                )}
                <span>Select All Filtered ({filteredClips.length})</span>
              </button>
              <span className="text-slate-400">{selectedIds.length} Selected Total</span>
            </div>

            <div className="space-y-2">
              {filteredClips.map((c) => {
                const isSelected = selectedIds.includes(c.id);
                return (
                  <div
                    key={c.id}
                    onClick={() => toggleSelect(c.id)}
                    className={`flex items-center justify-between p-3.5 rounded-xl border transition cursor-pointer ${
                      isSelected
                        ? "border-indigo-500/50 bg-indigo-500/5"
                        : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {isSelected ? (
                        <CheckSquare className="h-4 w-4 text-indigo-400 shrink-0" />
                      ) : (
                        <Square className="h-4 w-4 text-slate-500 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-xs font-bold text-white truncate">{c.title}</p>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                              c.status === "ready"
                                ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                                : "bg-amber-500/10 text-amber-300 border border-amber-500/30"
                            }`}
                          >
                            {c.status === "ready" ? "Ready" : c.status || "Draft"}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                          Project: <span className="text-slate-300">{c.project_title}</span> &bull;{" "}
                          {Math.round(c.duration || 0)}s &bull; {c.aspect_ratio || "9:16"} &bull;{" "}
                          {(c.clip_type || "viral_hook").replace(/_/g, " ")} &bull; Score:{" "}
                          {c.viral_score || 0}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={downloadingSingleId === c.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDownloadSingle(c.id, c.title, c.start_time, c.end_time);
                      }}
                      className="text-xs text-indigo-400 hover:text-indigo-300 p-1.5 rounded-lg hover:bg-indigo-500/10 flex items-center gap-1 transition disabled:opacity-50 shrink-0 cursor-pointer"
                    >
                      <Download
                        className={`h-3.5 w-3.5 ${
                          downloadingSingleId === c.id ? "animate-bounce" : ""
                        }`}
                      />
                      <span>
                        {downloadingSingleId === c.id ? "Downloading..." : "Single MP4"}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Full Batch Design Editor & Quality Export Modal */}
        {exportModalOpen && (
          <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/85 backdrop-blur-sm p-3 sm:p-6 overflow-y-auto">
            <div className="w-full max-w-6xl rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:p-6 space-y-5 shadow-2xl relative my-4">
              <button
                onClick={() => !downloading && setExportModalOpen(false)}
                className="absolute top-4 right-4 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>

              <div className="flex items-center gap-3 border-b border-slate-800 pb-4">
                <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-pink-600 flex items-center justify-center text-white shrink-0">
                  <Sliders className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-white">
                    Batch Design Studio &amp; Quality ZIP Export ({selectedIds.length} Clips)
                  </h3>
                  <p className="text-xs text-slate-400">
                    Customize 1 sample video below — Aspect Ratio, Framing, Subtitle Presets, AI Viral Suite, Placement, Colors, Audio, and Quality apply to all {selectedIds.length} clips.
                  </p>
                </div>
              </div>

              {exportError && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                  {exportError}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Column: Live Sample Video Preview */}
                <div className="lg:col-span-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                      <Film className="h-3.5 w-3.5 text-indigo-400" />
                      <span>Sample Preview</span>
                    </label>
                    <select
                      value={previewClip?.id || ""}
                      onChange={(e) => {
                        setForceSourcePreview(false);
                        setPreviewClipId(e.target.value);
                      }}
                      className="rounded-lg bg-slate-950 border border-slate-800 px-2 py-1 text-[11px] text-white max-w-[190px]"
                    >
                      {selectedClips.map((sc) => (
                        <option key={sc.id} value={sc.id}>
                          {sc.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4 flex items-center justify-center min-h-[380px]">
                    <div
                      className={`relative overflow-hidden rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center ${
                        (templateRatio === "keep" ? previewClip?.aspect_ratio : templateRatio) === "16:9"
                          ? "w-full aspect-video"
                          : (templateRatio === "keep" ? previewClip?.aspect_ratio : templateRatio) === "1:1"
                          ? "w-64 aspect-square"
                          : (templateRatio === "keep" ? previewClip?.aspect_ratio : templateRatio) === "4:5"
                          ? "w-56 aspect-[4/5]"
                          : "w-52 aspect-[9/16]"
                      }`}
                    >
                      {previewStreamUrl ? (
                        <video
                          key={previewStreamUrl}
                          src={previewStreamUrl}
                          controls
                          playsInline
                          preload="metadata"
                          onError={() => {
                            if (!forceSourcePreview) setForceSourcePreview(true);
                          }}
                          style={{ filter: filterCss }}
                          className={`w-full h-full ${
                            framingMode === "blur_fill" ? "object-contain bg-black/70" : "object-cover"
                          }`}
                        />
                      ) : (
                        <div className="text-center p-4 space-y-2">
                          <Play className="h-8 w-8 text-indigo-400 mx-auto" />
                          <p className="text-[11px] text-slate-400">
                            {previewClip?.title || "Sample Clip"}
                          </p>
                        </div>
                      )}

                      {applyTemplate && topHookBanner.trim() && (
                        <div className="absolute top-3 left-2 right-2 bg-white text-black text-[10px] font-extrabold text-center py-1 px-2 rounded shadow pointer-events-none">
                          {topHookBanner}
                        </div>
                      )}

                      {applyTemplate && burnSubtitles && (
                        <div
                          className={`absolute left-2 right-2 pointer-events-none px-2 ${
                            horizontalAlign === "left"
                              ? "text-left"
                              : horizontalAlign === "right"
                              ? "text-right"
                              : "text-center"
                          }`}
                          style={{ top: `${yOffsetPercent}%`, transform: "translateY(-50%)" }}
                        >
                          <span
                            className={`inline-block px-2 py-0.5 rounded font-extrabold ${
                              showBox ? "bg-black/85" : "bg-black/30"
                            }`}
                            style={{
                              color: primaryColor,
                              fontFamily: fontName,
                              fontSize: `${Math.max(11, Math.round(fontSize * 0.65))}px`,
                              textShadow: `1px 1px 2px ${outlineColor}`,
                            }}
                          >
                            {scriptMode === "hinglish" ? "YEH VIRAL " : "यह वायरल "}
                            <span style={{ color: highlightColor }}>
                              CLIP {autoEmojis ? "🔥" : ""}
                            </span>
                          </span>
                        </div>
                      )}

                      {applyTemplate && progressBar && (
                        <div className="absolute bottom-0 left-0 right-0 h-1.5 bg-black/50 pointer-events-none">
                          <div
                            className="h-full w-2/3"
                            style={{ backgroundColor: progressBarColor }}
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Quality Selector & Export CTA under Preview */}
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-white">
                        Export Quality (All Videos)
                      </label>
                      <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={enhanceVideo}
                          onChange={(e) => setEnhanceVideo(e.target.checked)}
                          className="accent-indigo-500"
                        />
                        <span>AI Enhance</span>
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {QUALITY_OPTIONS.map((q) => (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => setExportQuality(q.id)}
                          className={`p-2 rounded-xl border text-left transition cursor-pointer ${
                            exportQuality === q.id
                              ? "border-indigo-500 bg-indigo-600/20 text-white"
                              : "border-slate-800 bg-slate-900 text-slate-400 hover:text-white"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold">{q.label}</span>
                            {exportQuality === q.id && (
                              <CheckCircle2 className="h-3.5 w-3.5 text-indigo-400" />
                            )}
                          </div>
                          <p className="text-[10px] text-slate-400">{q.desc}</p>
                        </button>
                      ))}
                    </div>

                    {downloading && (
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-[11px] text-indigo-300 font-semibold">
                          <span>
                            Processing {exportProgress.completed}/{exportProgress.total} clips...
                          </span>
                          <span>{exportProgress.pct}%</span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-indigo-500 to-pink-500 transition-all duration-300"
                            style={{ width: `${exportProgress.pct}%` }}
                          />
                        </div>
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={downloading}
                      onClick={handleBatchDownloadZip}
                      className="w-full py-3 rounded-xl bg-gradient-to-r from-indigo-600 via-pink-600 to-amber-500 hover:opacity-95 font-bold text-white text-xs shadow-lg flex items-center justify-center gap-2 transition disabled:opacity-60 cursor-pointer"
                    >
                      {downloading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Building {exportQuality.toUpperCase()} ZIP...</span>
                        </>
                      ) : (
                        <>
                          <FileArchive className="h-4 w-4" />
                          <span>
                            Export {selectedIds.length} Clips ({exportQuality.toUpperCase()} ZIP)
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Right Column: Full Editor Controls */}
                <div className="lg:col-span-8 space-y-4 max-h-[75vh] overflow-y-auto pr-1">
                  {/* Apply Design Toggle */}
                  <label className="flex items-center justify-between p-3 rounded-xl border border-indigo-500/30 bg-indigo-500/10 cursor-pointer">
                    <div>
                      <p className="text-xs font-bold text-white flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
                        <span>Apply this exact design to all {selectedIds.length} selected clips</span>
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Every selected video will be rendered with these exact settings before ZIP export.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={applyTemplate}
                      onChange={(e) => setApplyTemplate(e.target.checked)}
                      className="h-4 w-4 accent-indigo-500"
                    />
                  </label>

                  {applyTemplate && (
                    <div className="space-y-4">
                      {/* Aspect Ratio & Vertical Framing Mode */}
                      <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-bold text-white mb-2">
                              Aspect Ratio
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                              {[
                                { id: "9:16", label: "9:16 (Shorts)" },
                                { id: "1:1", label: "1:1 (Square)" },
                                { id: "4:5", label: "4:5 (Feed)" },
                                { id: "16:9", label: "16:9 (Wide)" },
                              ].map((r) => (
                                <button
                                  key={r.id}
                                  type="button"
                                  onClick={() => setTemplateRatio(r.id)}
                                  className={`px-2.5 py-2 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                                    templateRatio === r.id
                                      ? "border-indigo-500 bg-indigo-600/20 text-white"
                                      : "border-slate-800 bg-slate-900 text-slate-400 hover:text-white"
                                  }`}
                                >
                                  {r.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-white mb-2">
                              Vertical Framing Mode
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                              {[
                                { id: "center", label: "Center Crop" },
                                { id: "face_track", label: "Face Tracking" },
                                { id: "blur_fill", label: "Blurred Fill" },
                                { id: "split_screen", label: "👥 2-Speaker Split" },
                              ].map((f) => (
                                <button
                                  key={f.id}
                                  type="button"
                                  onClick={() => setFramingMode(f.id)}
                                  className={`px-2.5 py-2 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                                    framingMode === f.id
                                      ? "border-pink-500 bg-pink-600/20 text-white"
                                      : "border-slate-800 bg-slate-900 text-slate-400 hover:text-white"
                                  }`}
                                >
                                  {f.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Subtitle Customizer + Script Switcher + Display Mode */}
                      <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h4 className="text-xs font-bold text-white">Subtitle Customizer</h4>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setScriptMode((m) => (m === "devanagari" ? "hinglish" : "devanagari"))
                              }
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 text-[11px] font-semibold text-indigo-300 hover:bg-indigo-500/20 cursor-pointer"
                            >
                              <Languages className="h-3.5 w-3.5" />
                              <span>
                                🔤 Script: {scriptMode === "devanagari" ? "Devanagari ⇄ Hinglish" : "Hinglish ⇄ Devanagari"}
                              </span>
                            </button>
                            <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={burnSubtitles}
                                onChange={(e) => setBurnSubtitles(e.target.checked)}
                                className="accent-indigo-500"
                              />
                              <span>Enable Subtitles</span>
                            </label>
                          </div>
                        </div>

                        {/* Caption Display Mode */}
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-400 mb-2">
                            Caption Display Mode (Animation &amp; Structure)
                          </label>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {DISPLAY_MODES.map((dm) => (
                              <button
                                key={dm.id}
                                type="button"
                                onClick={() => setDisplayMode(dm.id)}
                                className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                                  displayMode === dm.id
                                    ? "border-indigo-500 bg-indigo-600/20 text-white"
                                    : "border-slate-800 bg-slate-900 text-slate-400 hover:text-white"
                                }`}
                              >
                                <p className="text-xs font-bold">{dm.title}</p>
                                <p className="text-[10px] text-slate-400 mt-0.5">{dm.desc}</p>
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Signature Creator Subtitle Presets */}
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-400 mb-2">
                            ⚡ Signature Creator Subtitle Presets (Choose Style)
                          </label>
                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                            {SIGNATURE_PRESETS.map((p) => (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => handlePresetChange(p.id)}
                                className={`px-2.5 py-2 rounded-lg border text-[11px] font-semibold text-left transition cursor-pointer ${
                                  presetId === p.id
                                    ? "border-amber-400 bg-amber-500/15 text-white"
                                    : "border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700"
                                }`}
                              >
                                {p.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* AI Viral Production Suite */}
                      <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-3">
                        <h4 className="text-xs font-bold text-white">AI Viral Production Suite</h4>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <label className="flex items-start gap-2.5 p-2.5 rounded-xl border border-slate-800 bg-slate-900 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={autoBroll}
                              onChange={(e) => setAutoBroll(e.target.checked)}
                              className="mt-0.5 accent-indigo-500"
                            />
                            <div>
                              <p className="text-xs font-bold text-white">🎬 Auto B-Roll</p>
                              <p className="text-[10px] text-slate-400">Cutaway footage overlays</p>
                            </div>
                          </label>

                          <label className="flex items-start gap-2.5 p-2.5 rounded-xl border border-slate-800 bg-slate-900 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={stickerPopups}
                              onChange={(e) => setStickerPopups(e.target.checked)}
                              className="mt-0.5 accent-pink-500"
                            />
                            <div>
                              <p className="text-xs font-bold text-white">🎭 Sticker Popups</p>
                              <p className="text-[10px] text-slate-400">Bouncy emojis &amp; icons</p>
                            </div>
                          </label>

                          <div className="p-2.5 rounded-xl border border-slate-800 bg-slate-900 space-y-1.5">
                            <label className="flex items-start gap-2.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={sfxEnabled}
                                onChange={(e) => setSfxEnabled(e.target.checked)}
                                className="mt-0.5 accent-emerald-500"
                              />
                              <div>
                                <p className="text-xs font-bold text-white">🔊 SFX Sound Effects</p>
                                <p className="text-[10px] text-slate-400">Whoosh, pop &amp; chimes</p>
                              </div>
                            </label>
                            {sfxEnabled && (
                              <div className="flex items-center gap-2 text-[10px] text-slate-300 pt-1">
                                <Volume2 className="h-3 w-3 text-emerald-400" />
                                <span>SFX Volume: {sfxVolume}%</span>
                                <input
                                  type="range"
                                  min={0}
                                  max={100}
                                  value={sfxVolume}
                                  onChange={(e) => setSfxVolume(Number(e.target.value))}
                                  className="flex-1 accent-emerald-500"
                                />
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl border border-indigo-500/20 bg-indigo-950/20">
                          <div>
                            <p className="text-xs font-bold text-white">
                              🧠 AI Smart Placement &amp; Auto-Adjust
                            </p>
                            <p className="text-[10px] text-slate-400">
                              AI analyzes speaker faces and scene action to position titles and subtitles where they look best.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={handleAiSmartPlacement}
                            className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white shrink-0 cursor-pointer"
                          >
                            Auto-Adjust with AI
                          </button>
                        </div>

                        <label className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-800 bg-slate-900 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={autoEmojis}
                            onChange={(e) => setAutoEmojis(e.target.checked)}
                            className="accent-amber-500"
                          />
                          <div>
                            <p className="text-xs font-bold text-white">
                              ✨ Auto-Inject Contextual Emojis
                            </p>
                            <p className="text-[10px] text-slate-400">
                              ScaleReach &amp; Clucap AI engine injects viral emojis on keywords (money, fire, shock, rocket)
                            </p>
                          </div>
                        </label>
                      </div>

                      {/* Typography, Manual Placement & Colors */}
                      <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <label className="text-xs font-bold text-white">Font Family</label>
                              <label className="inline-flex items-center gap-1 text-[10px] text-indigo-400 hover:text-indigo-300 cursor-pointer font-semibold">
                                <Upload className="h-3 w-3" />
                                <span>{uploadedFontName ? uploadedFontName : "Upload .TTF/.OTF"}</span>
                                <input
                                  type="file"
                                  accept=".ttf,.otf"
                                  onChange={handleFontUpload}
                                  className="hidden"
                                />
                              </label>
                            </div>
                            <select
                              value={fontName}
                              onChange={(e) => setFontName(e.target.value)}
                              className="w-full rounded-lg bg-slate-900 border border-slate-800 px-3 py-2 text-xs text-white"
                            >
                              <option value="Impact">Impact (Viral Hook Classic)</option>
                              <option value="Montserrat">Montserrat (Modern Bold)</option>
                              <option value="Arial Black">Arial Black (Heavy Stroke)</option>
                              <option value="Poppins">Poppins (Creator Clean)</option>
                              <option value="Playfair Display">Playfair Display (Editorial)</option>
                              <option value="Nirmala UI">Nirmala UI (Hindi / Devanagari)</option>
                              <option value="Inter">Inter (Minimal)</option>
                              {uploadedFontName && (
                                <option value={fontName}>{fontName} (Uploaded)</option>
                              )}
                            </select>
                          </div>

                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <label className="text-xs font-bold text-white">Font Size</label>
                              <span className="text-xs font-mono text-indigo-300">{fontSize}px</span>
                            </div>
                            <input
                              type="range"
                              min={14}
                              max={64}
                              value={fontSize}
                              onChange={(e) => setFontSize(Number(e.target.value))}
                              className="w-full accent-indigo-500 mt-2"
                            />
                          </div>
                        </div>

                        {/* Manual Caption Placement */}
                        <div className="space-y-2 border-t border-slate-800 pt-3">
                          <div className="flex items-center justify-between">
                            <label className="text-xs font-bold text-white">
                              🎯 Manual Caption Placement (Adjust Anywhere)
                            </label>
                            <span className="text-xs font-mono text-pink-400">
                              {yOffsetPercent}% from Top
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {[
                              { label: "Top (18%)", val: 18 },
                              { label: "Upper (32%)", val: 32 },
                              { label: "Center (50%)", val: 50 },
                              { label: "Lower (74%)", val: 74 },
                              { label: "Bottom (85%)", val: 85 },
                            ].map((pos) => (
                              <button
                                key={pos.val}
                                type="button"
                                onClick={() => setYOffsetPercent(pos.val)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                                  yOffsetPercent === pos.val
                                    ? "border-pink-500 bg-pink-600/20 text-white"
                                    : "border-slate-800 bg-slate-900 text-slate-400 hover:text-white"
                                }`}
                              >
                                {pos.label}
                              </button>
                            ))}
                          </div>
                          <div className="flex items-center gap-3 pt-1">
                            <span className="text-[11px] text-slate-400 shrink-0">
                              Vertical Position (Top ⇄ Bottom)
                            </span>
                            <input
                              type="range"
                              min={10}
                              max={92}
                              value={yOffsetPercent}
                              onChange={(e) => setYOffsetPercent(Number(e.target.value))}
                              className="flex-1 accent-pink-500"
                            />
                            <span className="text-xs font-mono text-white w-9 text-right">
                              {yOffsetPercent}%
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] text-slate-400">Horizontal Align:</span>
                              {(["left", "center", "right"] as const).map((al) => (
                                <button
                                  key={al}
                                  type="button"
                                  onClick={() => setHorizontalAlign(al)}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize border cursor-pointer ${
                                    horizontalAlign === al
                                      ? "border-indigo-500 bg-indigo-600/20 text-white"
                                      : "border-slate-800 bg-slate-900 text-slate-400"
                                  }`}
                                >
                                  {al}
                                </button>
                              ))}
                            </div>

                            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={showBox}
                                onChange={(e) => setShowBox(e.target.checked)}
                                className="accent-indigo-500"
                              />
                              <span>Solid Background Box</span>
                            </label>
                          </div>
                        </div>

                        {/* Colors */}
                        <div className="grid grid-cols-3 gap-3 border-t border-slate-800 pt-3">
                          <div>
                            <label className="block text-[11px] text-slate-400 mb-1">
                              Text Color
                            </label>
                            <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-lg px-2 py-1">
                              <input
                                type="color"
                                value={primaryColor}
                                onChange={(e) => setPrimaryColor(e.target.value)}
                                className="h-6 w-7 bg-transparent cursor-pointer"
                              />
                              <span className="text-[11px] font-mono text-white">{primaryColor}</span>
                            </div>
                          </div>

                          <div>
                            <label className="block text-[11px] text-slate-400 mb-1">
                              Active Highlight
                            </label>
                            <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-lg px-2 py-1">
                              <input
                                type="color"
                                value={highlightColor}
                                onChange={(e) => setHighlightColor(e.target.value)}
                                className="h-6 w-7 bg-transparent cursor-pointer"
                              />
                              <span className="text-[11px] font-mono text-white">{highlightColor}</span>
                            </div>
                          </div>

                          <div>
                            <label className="block text-[11px] text-slate-400 mb-1">
                              Outline / Shadow
                            </label>
                            <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-lg px-2 py-1">
                              <input
                                type="color"
                                value={outlineColor}
                                onChange={(e) => setOutlineColor(e.target.value)}
                                className="h-6 w-7 bg-transparent cursor-pointer"
                              />
                              <span className="text-[11px] font-mono text-white">{outlineColor}</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Audio Enhancement & Video Polish */}
                      <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-3">
                        <h4 className="text-xs font-bold text-white">Audio Enhancement &amp; Polish</h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer p-2 rounded-lg bg-slate-900 border border-slate-800">
                            <input
                              type="checkbox"
                              checked={normalizeAudio}
                              onChange={(e) => setNormalizeAudio(e.target.checked)}
                              className="accent-emerald-500"
                            />
                            <span>EBU R128 Broadcast Loudness Normalization</span>
                          </label>

                          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer p-2 rounded-lg bg-slate-900 border border-slate-800">
                            <input
                              type="checkbox"
                              checked={trimSilence}
                              onChange={(e) => setTrimSilence(e.target.checked)}
                              className="accent-amber-500"
                            />
                            <span>Trim Unnatural Dead Silences</span>
                          </label>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <select
                            value={videoFilter}
                            onChange={(e) => setVideoFilter(e.target.value)}
                            className="rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-2 text-xs text-white"
                          >
                            <option value="none">Filter: None</option>
                            <option value="vibrant">Filter: Vibrant</option>
                            <option value="cinematic">Filter: Cinematic</option>
                            <option value="bw">Filter: B&amp;W</option>
                          </select>

                          <select
                            value={cameraAnimation}
                            onChange={(e) => setCameraAnimation(e.target.value)}
                            className="rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-2 text-xs text-white"
                          >
                            <option value="none">Cam: Static</option>
                            <option value="zoom_in">Cam: Zoom In</option>
                            <option value="ken_burns">Cam: Ken Burns</option>
                          </select>

                          <input
                            type="text"
                            value={topHookBanner}
                            onChange={(e) => setTopHookBanner(e.target.value)}
                            placeholder="Optional Top Hook Banner..."
                            className="rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-2 text-xs text-white placeholder-slate-500"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
