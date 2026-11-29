"use client";

import React, { Suspense, useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import DashboardLayout from "../../../components/DashboardLayout";
import { useAuth } from "../../../context/AuthContext";
import api from "../../../lib/api";
import {
  Scissors,
  Play,
  Pause,
  Download,
  Share2,
  Crop,
  Captions,
  Volume2,
  Sliders,
  Sparkles,
  RefreshCw,
  Clock,
  Check,
  ArrowRight,
  ChevronDown,
  Layers,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Palette,
  Camera,
  Film,
  Plus,
  Trash2,
  RotateCcw,
  FileDown,
  FileText,
  Type
} from "lucide-react";

function EditVideoStudioContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClipId = searchParams?.get("clipId");
  const { token } = useAuth();

  const videoRef = useRef<HTMLVideoElement>(null);

  // Clips list and selected active clip
  const [clips, setClips] = useState<any[]>([]);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [activeClip, setActiveClip] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Playback & Scrubber State
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [isLooping, setIsLooping] = useState(true);
  const [timelineZoom, setTimelineZoom] = useState(1.0); // 1.0x to 2.5x

  // Studio Edit Properties
  const [clipTitle, setClipTitle] = useState("");
  const [startTime, setStartTime] = useState(0);
  const [endTime, setEndTime] = useState(30);
  const [aspectRatio, setAspectRatio] = useState("9:16");
  const [framingMode, setFramingMode] = useState("center");
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [videoFilter, setVideoFilter] = useState("none");
  const [cameraAnimation, setCameraAnimation] = useState("none");
  const [transitionStyle, setTransitionStyle] = useState("none");

  // Multi-Track Timeline Splits & Keyframes
  const [splitMarkers, setSplitMarkers] = useState<number[]>([]);
  const [faceKeyframes, setFaceKeyframes] = useState<any[]>([]);

  // Subtitles & Captions State
  const [editableSegments, setEditableSegments] = useState<any[]>([]);
  const [selectedPreset, setSelectedPreset] = useState("hormozi");
  const [displayMode, setDisplayMode] = useState<string>("karaoke");
  const [isDownloadingMp4, setIsDownloadingMp4] = useState(false);
  const [downloadQuality, setDownloadQuality] = useState("1080p");
  const [enhanceQuality, setEnhanceQuality] = useState(true);
  const [exportingSubFormat, setExportingSubFormat] = useState<string | null>(null);
  const [showSubExportMenu, setShowSubExportMenu] = useState(false);
  const [fontName, setFontName] = useState("Impact");
  const [fontSize, setFontSize] = useState(42);
  const [primaryColor, setPrimaryColor] = useState("#FFFFFF");
  const [highlightColor, setHighlightColor] = useState("#FFE600");
  const [outlineColor, setOutlineColor] = useState("#000000");
  const [showBox, setShowBox] = useState(false);
  const [subPosition, setSubPosition] = useState("lower_third");
  const [yOffsetPercent, setYOffsetPercent] = useState<number>(74);

  // Audio & Overlays
  const [volume, setVolume] = useState<number>(1.0);
  const [normalizeAudio, setNormalizeAudio] = useState(true);
  const [trimSilence, setTrimSilence] = useState(false);
  const [topHookBanner, setTopHookBanner] = useState("");
  const [watermarkText, setWatermarkText] = useState("");
  const [progressBar, setProgressBar] = useState(false);
  const [progressBarColor, setProgressBarColor] = useState("pink");

  // Inspector Tab
  const [inspectorTab, setInspectorTab] = useState<"style" | "filter" | "camera" | "captions" | "audio">("style");

  // Save & Render State
  const [isSaving, setIsSaving] = useState(false);
  const [isRendering, setIsRendering] = useState(false);
  const [renderProgress, setRenderProgress] = useState(0);
  const [resyncingCaptions, setResyncingCaptions] = useState(false);
  const [resumedBannerTime, setResumedBannerTime] = useState<number | null>(null);

  // 1. Initial Load: Fetch all user clips
  useEffect(() => {
    const loadClips = async () => {
      if (!token) return;
      try {
        const res = await api.get("/clips/all/user-clips");
        const list = res.data || [];
        setClips(list);

        if (list.length > 0) {
          const target = queryClipId ? list.find((c: any) => c.id === queryClipId) || list[0] : list[0];
          setSelectedClipId(target.id);
          await loadClipDetails(target.id);
        }
      } catch (e: any) {
        if (e?.response?.status !== 401) {
          console.error("Failed to load clips for studio", e);
        }
      } finally {
        setLoading(false);
      }
    };
    if (token) {
      loadClips();
    }
  }, [queryClipId, token]);

  // 2. Load active clip details into studio workspace
  const loadClipDetails = async (id: string) => {
    try {
      const res = await api.get(`/clips/clip/${id}`);
      const c = res.data;
      setActiveClip(c);
      setClipTitle(c.title || "");
      setStartTime(c.start_time || 0);
      setEndTime(c.end_time || 30);
      setAspectRatio(c.aspect_ratio || "9:16");
      setFramingMode(c.framing_mode || "center");

      const style = c.caption_style || {};
      if (style.preset) setSelectedPreset(style.preset);
      if (style.display_mode) setDisplayMode(style.display_mode);
      if (style.font_name) setFontName(style.font_name);
      if (style.font_size) setFontSize(style.font_size);
      if (style.primary_color) setPrimaryColor(style.primary_color);
      if (style.highlight_color) setHighlightColor(style.highlight_color);
      if (style.outline_color) setOutlineColor(style.outline_color);
      if (style.show_box !== undefined) setShowBox(style.show_box);
      if (style.position) setSubPosition(style.position);
      if (style.y_offset_percent !== undefined) setYOffsetPercent(style.y_offset_percent);
      else setYOffsetPercent(74);

      if (style.video_filter) setVideoFilter(style.video_filter);
      if (style.playback_speed) setPlaybackSpeed(Number(style.playback_speed));
      if (style.camera_animation) setCameraAnimation(style.camera_animation);
      if (style.transition) setTransitionStyle(style.transition);
      if (style.top_hook_banner) setTopHookBanner(style.top_hook_banner);
      if (style.watermark_text) setWatermarkText(style.watermark_text);
      if (style.progress_bar !== undefined) setProgressBar(style.progress_bar);
      if (style.progress_bar_color) setProgressBarColor(style.progress_bar_color);

      if (c.face_keyframes && c.face_keyframes.length > 0) {
        setFaceKeyframes(c.face_keyframes);
      } else {
        setFaceKeyframes([]);
      }

      if (c.segments) {
        setEditableSegments(c.segments.map((s: any) => ({ ...s })));
      } else {
        setEditableSegments([]);
      }

      // Resume position
      const savedPos = c.last_edit_position || c.start_time || 0;
      if (savedPos > (c.start_time || 0) + 0.5 && savedPos < (c.end_time || 30)) {
        setResumedBannerTime(savedPos);
        setCurrentTime(savedPos);
        if (videoRef.current) {
          videoRef.current.currentTime = savedPos;
        }
      } else {
        setCurrentTime(c.start_time || 0);
        if (videoRef.current) {
          videoRef.current.currentTime = c.start_time || 0;
        }
      }
    } catch (err) {
      console.error("Failed to load clip details", err);
    }
  };

  // Switch active clip
  const handleSelectClip = async (id: string) => {
    setSelectedClipId(id);
    setIsPlaying(false);
    await loadClipDetails(id);
  };

  // Video Filter CSS
  const getVideoFilterCss = (preset: string) => {
    switch (preset) {
      case "cinematic": return "contrast(1.15) saturate(1.25) sepia(0.12)";
      case "vibrant": return "contrast(1.2) saturate(1.4) brightness(1.03)";
      case "moody": return "contrast(1.15) saturate(1.05) hue-rotate(-10deg)";
      case "vintage": return "contrast(1.1) saturate(0.85) sepia(0.25)";
      case "cyberpunk": return "contrast(1.3) saturate(1.5) hue-rotate(15deg)";
      case "bw": return "grayscale(1.0) contrast(1.2)";
      default: return "none";
    }
  };

  // Active Focal Pan Calculation
  const getActiveFocalX = () => {
    if (faceKeyframes && faceKeyframes.length > 0) {
      const sorted = [...faceKeyframes].sort((a, b) => a.time - b.time);
      const relTime = Math.max(0, currentTime - startTime);
      let active = sorted[0];
      for (const kf of sorted) {
        if (relTime >= kf.time) {
          active = kf;
        }
      }
      return active.center_x ?? 0.5;
    }
    return activeClip?.face_center_x ?? 0.5;
  };

  // Click on video preview to pan camera to speaker
  const handleVideoPreviewClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (framingMode !== "face_track") return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = Math.max(0.1, Math.min(0.9, (e.clientX - rect.left) / rect.width));
    const relTime = Math.max(0, currentTime - startTime);

    setFaceKeyframes((prev) => {
      const existingIdx = prev.findIndex((k) => Math.abs(k.time - relTime) < 0.8);
      const label = clickX < 0.35 ? "Speaker Left" : clickX > 0.65 ? "Speaker Right" : "Center";
      if (existingIdx >= 0) {
        const updated = [...prev];
        updated[existingIdx] = { ...updated[existingIdx], center_x: clickX, label };
        return updated;
      } else {
        const updated = [...prev, { time: Number(relTime.toFixed(1)), center_x: clickX, label }];
        return updated.sort((a, b) => a.time - b.time);
      }
    });
  };

  // CapCut Preset Applicator
  const applyPreset = async (name: string) => {
    setSelectedPreset(name);
    if (name === "hormozi") {
      setFontName("Impact");
      setFontSize(42);
      setPrimaryColor("#FFFFFF");
      setHighlightColor("#FFE600");
      setOutlineColor("#000000");
      setShowBox(false);
      setYOffsetPercent(74);
    } else if (name === "mrbeast") {
      setFontName("Arial Black");
      setFontSize(44);
      setPrimaryColor("#00F0FF");
      setHighlightColor("#FFE600");
      setOutlineColor("#000000");
      setShowBox(false);
      setYOffsetPercent(72);
    } else if (name === "neon" || name === "cyberpunk") {
      setFontName("Montserrat");
      setFontSize(42);
      setPrimaryColor("#00FFFF");
      setHighlightColor("#FFFF00");
      setOutlineColor("#000000");
      setShowBox(false);
      setYOffsetPercent(70);
    } else if (name === "ali_abdaal") {
      setFontName("Playfair Display");
      setFontSize(36);
      setPrimaryColor("#F8FAFC");
      setHighlightColor("#CBD5E1");
      setOutlineColor("#0F172A");
      setShowBox(true);
      setYOffsetPercent(80);
    } else if (name === "desi_creator") {
      setFontName("Nirmala UI");
      setFontSize(40);
      setPrimaryColor("#FFFFFF");
      setHighlightColor("#FDE047");
      setOutlineColor("#000000");
      setShowBox(true);
      setYOffsetPercent(75);
    } else if (name === "submagic") {
      setFontName("Arial Black");
      setFontSize(42);
      setPrimaryColor("#00F0FF");
      setHighlightColor("#00FF66");
      setOutlineColor("#000000");
      setShowBox(false);
      setYOffsetPercent(74);
    } else if (name === "red_alert") {
      setFontName("Impact");
      setFontSize(44);
      setPrimaryColor("#FFFFFF");
      setHighlightColor("#FF1E27");
      setOutlineColor("#000000");
      setShowBox(true);
      setYOffsetPercent(20);
    } else if (name === "golden_luxury") {
      setFontName("Cinzel");
      setFontSize(38);
      setPrimaryColor("#FFFBEB");
      setHighlightColor("#F59E0B");
      setOutlineColor("#000000");
      setShowBox(true);
      setYOffsetPercent(78);
    } else if (name === "clean_reveal" || name === "cinematic") {
      setFontName("Roboto");
      setFontSize(36);
      setPrimaryColor("#FFFFFF");
      setHighlightColor("#38BDF8");
      setOutlineColor("#000000");
      setShowBox(false);
      setYOffsetPercent(82);
    }

    if (selectedClipId) {
      try {
        await api.post(`/clips/clip/${selectedClipId}/apply-caption-type`, {
          preset: name,
          display_mode: displayMode
        });
      } catch (e) {}
    }
  };

  const handleSelectDisplayMode = async (mode: string) => {
    setDisplayMode(mode);
    if (selectedClipId) {
      try {
        await api.post(`/clips/clip/${selectedClipId}/apply-caption-type`, {
          display_mode: mode,
          preset: selectedPreset
        });
      } catch (e) {}
    }
  };

  // Play / Pause toggler
  const togglePlay = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      if (videoRef.current.currentTime < startTime || videoRef.current.currentTime >= endTime) {
        videoRef.current.currentTime = startTime;
        setCurrentTime(startTime);
      }
      videoRef.current.play();
      setIsPlaying(true);
    }
  };

  // CapCut Split Tool (Cut at playhead)
  const handleSplitAtPlayhead = () => {
    const rel = Number((currentTime - startTime).toFixed(1));
    const totalDuration = endTime - startTime;
    if (rel > 0.5 && rel < totalDuration - 0.5) {
      if (!splitMarkers.includes(rel)) {
        setSplitMarkers((prev) => [...prev, rel].sort((a, b) => a - b));
      }
    }
  };

  // CapCut Trim Start to Playhead
  const handleTrimStartToPlayhead = () => {
    if (currentTime < endTime - 1.0) {
      const newStart = Number(currentTime.toFixed(1));
      setStartTime(newStart);
      alert(`Trimmed start to ${newStart}s`);
    }
  };

  // CapCut Trim End to Playhead
  const handleTrimEndToPlayhead = () => {
    if (currentTime > startTime + 1.0) {
      const newEnd = Number(currentTime.toFixed(1));
      setEndTime(newEnd);
      alert(`Trimmed end to ${newEnd}s`);
    }
  };

  // Save Studio Settings
  const handleSaveStudio = async (silentParam?: boolean | React.MouseEvent) => {
    const silent = silentParam === true;
    if (!selectedClipId) return;
    setIsSaving(true);
    try {
      const payload: any = {
        title: clipTitle,
        start_time: startTime,
        end_time: endTime,
        aspect_ratio: aspectRatio,
        framing_mode: framingMode,
        face_keyframes: faceKeyframes,
        last_edit_position: Number(currentTime.toFixed(1)),
        caption_style: {
          display_mode: displayMode,
          preset: selectedPreset,
          font_name: fontName,
          font_size: fontSize,
          primary_color: primaryColor,
          highlight_color: highlightColor,
          outline_color: outlineColor,
          show_box: showBox,
          position: subPosition,
          y_offset_percent: yOffsetPercent,
          video_filter: videoFilter,
          playback_speed: playbackSpeed,
          camera_animation: cameraAnimation,
          transition: transitionStyle,
          top_hook_banner: topHookBanner,
          watermark_text: watermarkText,
          progress_bar: progressBar,
          progress_bar_color: progressBarColor,
          normalize_audio: normalizeAudio,
          trim_silence: trimSilence,
          volume_multiplier: volume
        }
      };

      const res = await api.put(`/clips/clip/${selectedClipId}`, payload);
      if (res.data?.segments) {
        setActiveClip((prev: any) => ({ ...prev, ...res.data, segments: res.data.segments }));
        setEditableSegments(res.data.segments.map((s: any) => ({ ...s })));
      }
      if (!silent) {
        alert("✅ CapCut Studio project saved successfully!");
      }
      return res.data;
    } catch (err: any) {
      if (!silent) {
        alert("Failed to save: " + (err.response?.data?.detail || err.message));
      }
      throw err;
    } finally {
      setIsSaving(false);
    }
  };

  // Resync Captions
  const handleResyncCaptions = async () => {
    if (!selectedClipId) return;
    setResyncingCaptions(true);
    try {
      const res = await api.post(`/clips/clip/${selectedClipId}/resync-transcript`);
      if (res.data?.segments) {
        setActiveClip((prev: any) => ({ ...prev, segments: res.data.segments }));
        setEditableSegments(res.data.segments.map((s: any) => ({ ...s })));
        alert(`Synchronized ${res.data.segments.length} subtitle segments for boundaries ${startTime}s - ${endTime}s!`);
      }
    } catch (e: any) {
      alert("Resync failed: " + (e.response?.data?.detail || e.message));
    } finally {
      setResyncingCaptions(false);
    }
  };

  // Helper to trigger authenticated browser download
  const downloadBlob = (blob: Blob, filename: string) => {
    const blobUrl = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(blobUrl);
  };

  // Direct MP4 Download (instant native browser download handoff)
  const handleDownloadMp4 = async () => {
    if (!selectedClipId) return;
    setIsDownloadingMp4(true);
    try {
      await Promise.race([
        handleSaveStudio(true).catch(() => {}),
        new Promise((r) => setTimeout(r, 2000)),
      ]);
      const token = typeof window !== "undefined" ? localStorage.getItem("clipforge_token") || "" : "";
      const filename = `${(clipTitle || "clip").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "_") || "clip"}_${downloadQuality}${enhanceQuality ? "_enhanced" : ""}.mp4`;
      const params = new URLSearchParams({
        quality: downloadQuality,
        enhance: enhanceQuality ? "1" : "0",
        start: String(startTime),
        end: String(endTime),
      });
      if (activeClip?.youtube_id) params.set("ytId", String(activeClip.youtube_id));
      if (token) params.set("token", token);
      const dlUrl = `/api/render/${encodeURIComponent(selectedClipId)}/download?${params.toString()}`;
      const a = document.createElement("a");
      a.href = dlUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err: any) {
      alert("Download failed: " + (err?.message || "Unknown error"));
    } finally {
      setTimeout(() => setIsDownloadingMp4(false), 1500);
    }
  };

  // Export Subtitles in multiple formats (.srt, .vtt, .ass, .txt, .json)
  const handleExportSubtitle = async (fmt: "srt" | "vtt" | "ass" | "txt" | "json") => {
    if (!selectedClipId) return;
    setExportingSubFormat(fmt);
    setShowSubExportMenu(false);
    try {
      const res = await api.get(`/clips/clip/${selectedClipId}/export/${fmt}`, { responseType: "blob" });
      const filename = `${(clipTitle || "clip").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "_") || "clip"}.${fmt}`;
      downloadBlob(new Blob([res.data]), filename);
    } catch (err: any) {
      alert(`Export ${fmt.toUpperCase()} failed: ` + (err.response?.data?.detail || err.message));
    } finally {
      setExportingSubFormat(null);
    }
  };

  // One-Click Render
  const handleStartRender = async () => {
    if (!selectedClipId) return;
    await handleSaveStudio();
    setIsRendering(true);
    setRenderProgress(10);
    try {
      await api.post(`/render/${selectedClipId}`, {
        burn_subtitles: true,
        auto_emojis: true,
        display_mode: displayMode,
        normalize_audio: normalizeAudio,
        trim_silence: trimSilence,
        volume_multiplier: volume,
        video_filter: videoFilter,
        playback_speed: playbackSpeed,
        progress_bar: progressBar,
        progress_bar_color: progressBarColor,
        top_hook_banner: topHookBanner,
        watermark_text: watermarkText,
        face_keyframes: faceKeyframes,
        camera_animation: cameraAnimation,
        transition: transitionStyle
      });

      // Poll progress
      const poll = setInterval(async () => {
        try {
          const res = await api.get(`/render/${selectedClipId}/status`);
          const status = res.data.status;
          setRenderProgress(res.data.progress || 50);
          if (status === "ready" || status === "completed") {
            clearInterval(poll);
            setIsRendering(false);
            setRenderProgress(100);
            alert("🚀 High-Definition MP4 Rendered Successfully! Downloading will start now.");
            await handleDownloadMp4();
          } else if (status === "failed") {
            clearInterval(poll);
            setIsRendering(false);
            alert("Render failed: " + (res.data.error_message || "Unknown error"));
          }
        } catch (e) {}
      }, 2000);
    } catch (err: any) {
      alert("Failed to start render: " + (err.response?.data?.detail || err.message));
      setIsRendering(false);
    }
  };

  // Script Switcher Devanagari ⇄ Hinglish
  const handleToggleScript = async () => {
    if (!selectedClipId) return;
    try {
      const res = await api.post(`/clips/clip/${selectedClipId}/transliterate`);
      if (res.data.segments) {
        setActiveClip((prev: any) => ({ ...prev, segments: res.data.segments }));
        setEditableSegments(res.data.segments.map((s: any) => ({ ...s })));
      }
      const label = res.data.script === "devanagari" ? "Devanagari (हिंदी)" : "Hinglish (Latin)";
      alert(`Subtitles converted to ${label}!`);
    } catch (e: any) {
      alert("Script switch failed: " + (e.response?.data?.detail || e.message));
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex h-96 items-center justify-center">
          <div className="flex items-center gap-3 text-slate-400">
            <RefreshCw className="h-6 w-6 animate-spin text-pink-500" />
            <span className="text-sm font-semibold">Loading CapCut Studio Workspace...</span>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  const activeDuration = Math.max(1, endTime - startTime);
  const activeSegmentsPool = editableSegments.length > 0 ? editableSegments : (activeClip?.segments || []);

  return (
    <DashboardLayout>
      <div className="space-y-4">
        {/* Top Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/90 px-6 py-4 shadow-xl backdrop-blur-md">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-pink-500 to-indigo-600 shadow-lg shadow-pink-500/20">
              <Scissors className="h-5 w-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold text-white">CapCut-Style Video Studio</h1>
                <span className="rounded-full bg-pink-500/10 px-2.5 py-0.5 text-[10px] font-bold text-pink-400 border border-pink-500/20">
                  Full Suite
                </span>
              </div>
              <p className="text-xs text-slate-400">Multi-track visual timeline, kinetic subtitles, camera pan & filters</p>
            </div>
          </div>

          {/* Clip Selector Dropdown */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <select
                value={selectedClipId || ""}
                onChange={(e) => handleSelectClip(e.target.value)}
                className="appearance-none rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 pr-8 text-xs font-semibold text-white outline-none focus:border-pink-500"
              >
                {clips.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({Math.round(c.duration)}s) {c.clip_type === "sequential_60s" ? "[✂️ 60s Part]" : "[🔥 Hook]"}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
            </div>

            {/* Save Studio State */}
            <button
              onClick={handleSaveStudio}
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition"
            >
              <Check className="h-3.5 w-3.5 text-emerald-400" />
              <span>{isSaving ? "Saving..." : "Save Edits"}</span>
            </button>

            {/* Direct Download MP4 with Quality Selector */}
            <div className="inline-flex items-center rounded-xl border border-emerald-500/40 bg-emerald-600/20 overflow-hidden">
              <select
                value={downloadQuality}
                onChange={(e) => setDownloadQuality(e.target.value)}
                className="bg-slate-900/90 px-2.5 py-2 text-xs font-bold text-emerald-300 outline-none border-r border-emerald-500/30 cursor-pointer"
                title="Select MP4 Download Quality"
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
                className={`px-2.5 py-2 text-xs font-bold border-r border-emerald-500/30 transition ${
                  enhanceQuality
                    ? "bg-amber-500/20 text-amber-300"
                    : "bg-slate-900/60 text-slate-400 hover:text-slate-200"
                }`}
                title="AI HD Quality Enhancement"
              >
                ✨ Enhance {enhanceQuality ? "ON" : "OFF"}
              </button>
              <button
                onClick={handleDownloadMp4}
                disabled={isDownloadingMp4 || isRendering}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-600/30 transition disabled:opacity-50"
                title="Download MP4 in selected quality"
              >
                <Download className={`h-3.5 w-3.5 ${isDownloadingMp4 ? "animate-bounce" : ""}`} />
                <span>{isDownloadingMp4 ? "Preparing..." : "Download MP4"}</span>
              </button>
            </div>

            {/* Subtitles Export Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowSubExportMenu(!showSubExportMenu)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition"
              >
                <FileDown className="h-3.5 w-3.5 text-indigo-400" />
                <span>Subtitles</span>
                <ChevronDown className="h-3 w-3 text-slate-400" />
              </button>

              {showSubExportMenu && (
                <div className="absolute right-0 top-full mt-2 w-44 rounded-xl border border-slate-700 bg-slate-900 shadow-2xl p-1.5 z-50 text-xs space-y-1">
                  <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-800">
                    Export Subtitles
                  </p>
                  {(["srt", "vtt", "ass", "txt", "json"] as const).map((fmt) => (
                    <button
                      key={fmt}
                      onClick={() => handleExportSubtitle(fmt)}
                      disabled={exportingSubFormat === fmt}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 flex items-center justify-between font-mono"
                    >
                      <span className="font-bold">.{fmt.toUpperCase()}</span>
                      <span className="text-[10px] text-slate-400 font-sans">
                        {fmt === "srt" ? "Universal" : fmt === "vtt" ? "Web / Reels" : fmt === "ass" ? "Styled ASS" : fmt === "txt" ? "Plain Text" : "Data JSON"}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Direct Export Button */}
            <button
              onClick={handleStartRender}
              disabled={isRendering}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-600 to-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-pink-500/25 hover:from-pink-500 hover:to-indigo-500 transition disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{isRendering ? `Rendering ${renderProgress}%...` : "Export MP4"}</span>
            </button>
          </div>
        </div>

        {/* Main Workspace: Center Canvas (Left 7 Cols) + Inspector (Right 5 Cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Center Canvas / Video Player Preview */}
          <div className="lg:col-span-7 flex flex-col items-center justify-center rounded-2xl border border-slate-800 bg-slate-950/90 p-4 relative min-h-[460px] overflow-hidden">
            {activeClip ? (
              <div
                onClick={handleVideoPreviewClick}
                className="relative flex items-center justify-center overflow-hidden rounded-xl shadow-2xl bg-black max-h-[440px] aspect-[9/16] cursor-crosshair border border-slate-800 group"
              >
                {activeClip?.youtube_id && !activeClip?.source_video_path ? (
                  <iframe
                    key={`${activeClip.youtube_id}-${Math.floor(startTime)}`}
                    src={`https://www.youtube.com/embed/${activeClip.youtube_id}?start=${Math.max(0, Math.floor(startTime))}&end=${Math.max(1, Math.ceil(endTime))}&rel=0`}
                    title={activeClip.title || "Clip preview"}
                    className="w-full h-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                ) : (
                <video
                  ref={videoRef}
                  src={`/storage/uploads/${activeClip.user_id}/${activeClip.source_video_path ? activeClip.source_video_path.split(/[\\/]/).pop() : ""}`}
                  controls={false}
                  onTimeUpdate={(e) => {
                    const t = e.currentTarget.currentTime;
                    setCurrentTime(t);
                    if (t >= endTime) {
                      if (isLooping) {
                        e.currentTarget.currentTime = startTime;
                        e.currentTarget.play().catch(() => {});
                      } else {
                        e.currentTarget.pause();
                        setIsPlaying(false);
                      }
                    } else if (t < startTime - 1.0) {
                      e.currentTarget.currentTime = startTime;
                    }
                  }}
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  className="w-full h-full object-cover transition-all"
                  style={{
                    objectPosition: `${(Number(getActiveFocalX() || 0.5) * 100).toFixed(1)}% ${((Number(activeClip?.face_center_y ?? 0.35)) * 100).toFixed(1)}%`,
                    filter: getVideoFilterCss(videoFilter),
                    transform: cameraAnimation === "zoom_in"
                      ? `scale(${1 + 0.12 * Math.min(1, Math.max(0, (currentTime - startTime) / activeDuration))})`
                      : cameraAnimation === "punch_in" && (currentTime - startTime) < 1.8
                      ? "scale(1.15)"
                      : "none",
                    transition: "transform 0.15s ease-out, object-position 0.25s ease-out"
                  }}
                />
                )}

                {/* Top Hook Banner */}
                {topHookBanner && (
                  <div className="absolute top-3 inset-x-3 z-30 flex justify-center pointer-events-none">
                    <div className="px-3.5 py-1.5 rounded-xl bg-black/85 border border-white/20 text-white font-black text-[11px] shadow-2xl uppercase tracking-wider text-center max-w-[92%] leading-tight">
                      {topHookBanner}
                    </div>
                  </div>
                )}

                {/* Creator Watermark */}
                {watermarkText && (
                  <div className="absolute bottom-6 right-3 z-30 pointer-events-none">
                    <div className="px-2 py-0.5 rounded-lg bg-black/50 border border-white/10 text-white/80 font-mono text-[9px]">
                      {watermarkText}
                    </div>
                  </div>
                )}

                {/* Shorts Retention Progress Bar */}
                {progressBar && (
                  <div className="absolute bottom-0 inset-x-0 h-1.5 bg-black/50 z-30 overflow-hidden pointer-events-none">
                    <div
                      className="h-full transition-all duration-75"
                      style={{
                        width: `${Math.min(100, Math.max(0, ((currentTime - startTime) / activeDuration) * 100))}%`,
                        backgroundColor: progressBarColor === "pink" ? "#EC4899" : progressBarColor === "yellow" ? "#EAB308" : progressBarColor === "cyan" ? "#06B6D4" : "#10B981"
                      }}
                    />
                  </div>
                )}

                {/* Live Kinetic Caption Overlay */}
                <div
                  className="absolute inset-x-4 pointer-events-none transition-all duration-100 flex"
                  style={{
                    top: `${yOffsetPercent}%`,
                    transform: "translateY(-50%)",
                    justifyContent: "center"
                  }}
                >
                  {(() => {
                    const activeSeg = activeSegmentsPool.find(
                      (s: any) => currentTime >= (s.start ?? s.start_time) && currentTime <= (s.end ?? s.end_time)
                    ) || (
                      activeSegmentsPool.find(
                        (s: any) => Math.abs(currentTime - (s.start ?? s.start_time)) < 0.6
                      )
                    ) || (!isPlaying && activeSegmentsPool.length > 0 ? activeSegmentsPool[0] : null);

                    if (!activeSeg) return null;

                    const words = Array.isArray(activeSeg?.words) ? activeSeg.words : [];
                    let renderedContent = null;

                    if (displayMode === "single_word" && words.length > 0) {
                      const activeWord = words.find((w: any) => currentTime >= w.start && currentTime <= w.end) || words[0];
                      renderedContent = (
                        <span
                          className="inline-block scale-125 font-black uppercase tracking-wider animate-pulse transition-transform"
                          style={{
                            color: highlightColor,
                            textShadow: `3px 3px 6px ${outlineColor}, -3px -3px 6px ${outlineColor}`
                          }}
                        >
                          {activeWord.word}
                        </span>
                      );
                    } else if (displayMode === "chunk_2_3" && words.length > 0) {
                      let activeIdx = words.findIndex((w: any) => currentTime >= w.start && currentTime <= w.end);
                      if (activeIdx < 0) activeIdx = 0;
                      const chunkStart = Math.floor(activeIdx / 3) * 3;
                      const chunkWords = words.slice(chunkStart, chunkStart + 3);
                      renderedContent = (
                        <div className="flex flex-wrap justify-center gap-1.5">
                          {chunkWords.map((w: any, idx: number) => {
                            const isWordActive = currentTime >= w.start && currentTime <= w.end;
                            return (
                              <span
                                key={idx}
                                className={`transition-all duration-75 inline-block ${
                                  isWordActive ? "scale-115 font-black -translate-y-0.5" : ""
                                }`}
                                style={{
                                  color: isWordActive ? highlightColor : primaryColor,
                                  textDecoration: isWordActive ? "underline" : "none"
                                }}
                              >
                                {w.word}
                              </span>
                            );
                          })}
                        </div>
                      );
                    } else if (displayMode === "sentence" || words.length === 0) {
                      renderedContent = <span>{activeSeg.text}</span>;
                    } else {
                      // karaoke (default)
                      renderedContent = (
                        <div className="flex flex-wrap justify-center gap-1">
                          {words.map((w: any, idx: number) => {
                            const isWordActive = currentTime >= w.start && currentTime <= w.end;
                            return (
                              <span
                                key={idx}
                                className={`transition-all duration-75 inline-block ${
                                  isWordActive ? "scale-110 font-black -translate-y-0.5" : ""
                                }`}
                                style={{
                                  color: isWordActive ? highlightColor : primaryColor,
                                  textDecoration: isWordActive ? "underline" : "none"
                                }}
                              >
                                {w.word}
                              </span>
                            );
                          })}
                        </div>
                      );
                    }

                    return (
                      <div
                        className="inline-block px-3.5 py-1.5 rounded-xl backdrop-blur-sm shadow-2xl max-w-[92%]"
                        style={{ backgroundColor: showBox ? "rgba(0,0,0,0.85)" : "transparent" }}
                      >
                        <div
                          className="font-extrabold uppercase tracking-wide leading-tight flex justify-center text-center"
                          style={{
                            fontFamily: fontName,
                            fontSize: `${Math.max(16, Math.min(56, Math.round(fontSize * 0.75)))}px`,
                            color: primaryColor,
                            textShadow: `2px 2px 4px ${outlineColor}, -2px -2px 4px ${outlineColor}`
                          }}
                        >
                          {renderedContent}
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* Face Pan Keyframe pill */}
                <div className="absolute top-2 left-2 z-20 px-2.5 py-1 rounded-full bg-indigo-600/90 border border-indigo-400/40 text-[9px] font-bold text-white flex items-center gap-1.5 shadow backdrop-blur-md pointer-events-none">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span>Pan: {(getActiveFocalX() * 100).toFixed(0)}% X {faceKeyframes.length > 0 ? `(${faceKeyframes.length} keyframes)` : "(Click to pan)"}</span>
                </div>
              </div>
            ) : (
              <div className="text-slate-500 text-sm">No clip selected</div>
            )}
          </div>

          {/* Right Inspector Panel (5 Cols) */}
          <div className="lg:col-span-5 space-y-4">
            {/* Inspector Navigation Tabs */}
            <div className="flex items-center rounded-xl border border-slate-800 bg-slate-900 p-1 text-xs">
              <button
                onClick={() => setInspectorTab("style")}
                className={`flex-1 py-2 rounded-lg font-bold transition flex items-center justify-center gap-1 ${
                  inspectorTab === "style" ? "bg-pink-600 text-white shadow" : "text-slate-400 hover:text-white"
                }`}
              >
                <Captions className="h-3.5 w-3.5" />
                <span>Styles</span>
              </button>
              <button
                onClick={() => setInspectorTab("filter")}
                className={`flex-1 py-2 rounded-lg font-bold transition flex items-center justify-center gap-1 ${
                  inspectorTab === "filter" ? "bg-pink-600 text-white shadow" : "text-slate-400 hover:text-white"
                }`}
              >
                <Palette className="h-3.5 w-3.5" />
                <span>Filters</span>
              </button>
              <button
                onClick={() => setInspectorTab("camera")}
                className={`flex-1 py-2 rounded-lg font-bold transition flex items-center justify-center gap-1 ${
                  inspectorTab === "camera" ? "bg-pink-600 text-white shadow" : "text-slate-400 hover:text-white"
                }`}
              >
                <Camera className="h-3.5 w-3.5" />
                <span>Camera</span>
              </button>
              <button
                onClick={() => setInspectorTab("captions")}
                className={`flex-1 py-2 rounded-lg font-bold transition flex items-center justify-center gap-1 ${
                  inspectorTab === "captions" ? "bg-pink-600 text-white shadow" : "text-slate-400 hover:text-white"
                }`}
              >
                <Film className="h-3.5 w-3.5" />
                <span>Transcript</span>
              </button>
              <button
                onClick={() => setInspectorTab("audio")}
                className={`flex-1 py-2 rounded-lg font-bold transition flex items-center justify-center gap-1 ${
                  inspectorTab === "audio" ? "bg-pink-600 text-white shadow" : "text-slate-400 hover:text-white"
                }`}
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span>Audio</span>
              </button>
            </div>

            {/* TAB CONTENT */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-4 max-h-[460px] overflow-y-auto">
              {/* STYLES TAB */}
              {inspectorTab === "style" && (
                <div className="space-y-4">
                  {/* Caption Display Mode Layout */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                        <Type className="h-3.5 w-3.5 text-pink-400" />
                        <span>Caption Display Mode</span>
                      </h4>
                      <span className="text-[10px] text-pink-400 font-semibold uppercase">{displayMode.replace('_', ' ')}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {[
                        { id: "karaoke", name: "🎤 Word Karaoke", desc: "Words illuminate in sync with voice" },
                        { id: "single_word", name: "🔥 1-Word Pop", desc: "TikTok / Reels 1-word punch" },
                        { id: "chunk_2_3", name: "⚡ 2-3 Word Chunks", desc: "Hormozi fast reading cards" },
                        { id: "sentence", name: "📜 Clean Sentence", desc: "Full subtitle line readable" }
                      ].map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => handleSelectDisplayMode(m.id)}
                          className={`p-2.5 rounded-xl border text-left transition ${
                            displayMode === m.id
                              ? "border-pink-500 bg-pink-500/15 text-white shadow-md shadow-pink-500/10"
                              : "border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700"
                          }`}
                        >
                          <p className="font-bold text-[11px]">{m.name}</p>
                          <p className="text-[9px] text-slate-400 mt-0.5">{m.desc}</p>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Creator Presets */}
                  <div className="space-y-2 pt-2 border-t border-slate-800">
                    <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-pink-400" />
                      <span>CapCut Creator Presets</span>
                    </h4>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {[
                        { id: "hormozi", name: "🔥 Hormozi", desc: "Yellow karaoke highlight" },
                        { id: "mrbeast", name: "⚡ MrBeast", desc: "Cyan bounce text pop" },
                        { id: "ali_abdaal", name: "✨ Ali Abdaal", desc: "Clean serif in dark card" },
                        { id: "desi_creator", name: "🇮🇳 Desi Creator", desc: "Devanagari Hindi typography" },
                        { id: "submagic", name: "💫 Submagic", desc: "Green highlight gradient" },
                        { id: "neon", name: "🤖 Cyberpunk Neon", desc: "Vibrant yellow / cyan glow" },
                        { id: "red_alert", name: "🚨 Red Alert", desc: "High CTR urgency hook" },
                        { id: "golden_luxury", name: "👑 Golden Luxury", desc: "Finance & luxury gold glow" },
                        { id: "clean_reveal", name: "🎬 Cinematic Clean", desc: "Subtle sky blue minimalism" }
                      ].map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => applyPreset(p.id)}
                          className={`p-2.5 rounded-xl border text-left transition ${
                            selectedPreset === p.id
                              ? "border-pink-500 bg-pink-500/15 text-white shadow-md shadow-pink-500/10"
                              : "border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700"
                          }`}
                        >
                          <p className="font-bold text-[11px]">{p.name}</p>
                          <p className="text-[9px] text-slate-400 mt-0.5">{p.desc}</p>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-800 space-y-3">
                    <label className="block text-xs font-semibold text-slate-300">
                      Subtitle Height Position ({yOffsetPercent}%)
                    </label>
                    <input
                      type="range"
                      min="15"
                      max="85"
                      value={yOffsetPercent}
                      onChange={(e) => setYOffsetPercent(Number(e.target.value))}
                      className="w-full accent-pink-500"
                    />
                  </div>
                </div>
              )}

              {/* FILTERS TAB */}
              {inspectorTab === "filter" && (
                <div className="space-y-4">
                  <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Palette className="h-3.5 w-3.5 text-indigo-400" />
                    <span>Color Grading LUTs & Filters</span>
                  </h4>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {[
                      { id: "none", name: "Original", desc: "Raw video colors" },
                      { id: "cinematic", name: "🎬 Cinematic", desc: "Warm tones & high contrast" },
                      { id: "vibrant", name: "✨ Vibrant", desc: "Pop colors for social feeds" },
                      { id: "moody", name: "🌙 Moody", desc: "Cool shadows, deep blacks" },
                      { id: "vintage", name: "📼 Vintage 90s", desc: "Warm sepia retro feel" },
                      { id: "cyberpunk", name: "🤖 Cyberpunk", desc: "Neon cyan/magenta shift" },
                      { id: "bw", name: "🖤 Noir B&W", desc: "Classic monochrome contrast" }
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setVideoFilter(f.id)}
                        className={`p-3 rounded-xl border text-left transition ${
                          videoFilter === f.id
                            ? "border-indigo-500 bg-indigo-500/10 text-white"
                            : "border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700"
                        }`}
                      >
                        <p className="font-bold">{f.name}</p>
                        <p className="text-[10px] text-slate-400 mt-0.5">{f.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* CAMERA TAB */}
              {inspectorTab === "camera" && (
                <div className="space-y-4">
                  <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Camera className="h-3.5 w-3.5 text-cyan-400" />
                    <span>Active Speaker Focus & Camera Moves</span>
                  </h4>
                  <div className="space-y-2">
                    <label className="text-xs text-slate-300 font-semibold">Framing Mode</label>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {[
                        { id: "face_track", name: "👤 Active Speaker Focus" },
                        { id: "center", name: "🎯 Center Crop" },
                        { id: "blur_fill", name: "✨ Blurred Background" },
                        { id: "split_2speaker", name: "👥 2-Speaker Split" }
                      ].map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setFramingMode(m.id)}
                          className={`p-2.5 rounded-xl border text-center font-bold transition ${
                            framingMode === m.id
                              ? "border-cyan-500 bg-cyan-500/10 text-white"
                              : "border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700"
                          }`}
                        >
                          {m.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-800 space-y-2">
                    <label className="text-xs text-slate-300 font-semibold">Camera Punch & Transitions</label>
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      {[
                        { id: "none", name: "Static" },
                        { id: "zoom_in", name: "Slow Zoom" },
                        { id: "punch_in", name: "Punch-in Hook" }
                      ].map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => setCameraAnimation(a.id)}
                          className={`p-2 rounded-xl border text-center font-bold text-[11px] transition ${
                            cameraAnimation === a.id
                              ? "border-pink-500 bg-pink-500/10 text-white"
                              : "border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700"
                          }`}
                        >
                          {a.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TRANSCRIPT TAB */}
              {inspectorTab === "captions" && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Captions className="h-3.5 w-3.5 text-pink-400" />
                      <span>Interactive Transcript ({activeSegmentsPool.length})</span>
                    </h4>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleToggleScript}
                        className="px-2 py-1 rounded-lg bg-indigo-600/30 border border-indigo-500 text-indigo-300 hover:bg-indigo-600/50 text-[10px] font-bold"
                      >
                        🔤 Devanagari ⇄ Hinglish
                      </button>
                      <button
                        type="button"
                        onClick={handleResyncCaptions}
                        disabled={resyncingCaptions}
                        className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold flex items-center gap-1"
                      >
                        <RefreshCw className={`h-3 w-3 ${resyncingCaptions ? "animate-spin" : ""}`} />
                        <span>Resync</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                    {activeSegmentsPool.map((seg: any, idx: number) => {
                      const sStart = Number(seg.start ?? seg.start_time ?? 0);
                      const sEnd = Number(seg.end ?? seg.end_time ?? 0);
                      const isCurrent = currentTime >= sStart && currentTime <= sEnd;
                      return (
                        <div
                          key={seg.id || idx}
                          onClick={() => {
                            if (videoRef.current) {
                              videoRef.current.currentTime = sStart;
                              setCurrentTime(sStart);
                            }
                          }}
                          className={`p-2.5 rounded-xl border text-xs cursor-pointer transition ${
                            isCurrent
                              ? "border-pink-500 bg-pink-500/10 text-white"
                              : "border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700"
                          }`}
                        >
                          <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1">
                            <span className="font-mono">{sStart.toFixed(1)}s &rarr; {sEnd.toFixed(1)}s</span>
                            {isCurrent && <span className="text-pink-400 font-bold">● Active</span>}
                          </div>
                          <p className="font-medium">{seg.text}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* AUDIO TAB */}
              {inspectorTab === "audio" && (
                <div className="space-y-4">
                  <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Audio Master Controls</span>
                  </h4>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-slate-300 font-semibold">
                      <span>Volume Multiplier</span>
                      <span className="text-emerald-400 font-mono">{(volume * 100).toFixed(0)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0.2"
                      max="2.0"
                      step="0.05"
                      value={volume}
                      onChange={(e) => setVolume(Number(e.target.value))}
                      className="w-full accent-emerald-500"
                    />
                  </div>

                  <div className="space-y-2 pt-2 border-t border-slate-800">
                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={normalizeAudio}
                        onChange={(e) => setNormalizeAudio(e.target.checked)}
                        className="rounded accent-emerald-500"
                      />
                      <span>⚡ Auto-Normalize Voice Volume (dynaudnorm)</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={trimSilence}
                        onChange={(e) => setTrimSilence(e.target.checked)}
                        className="rounded accent-emerald-500"
                      />
                      <span>🔇 Trim Silence Gaps</span>
                    </label>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Multi-Track Visual Timeline (Bottom Workspace) */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 space-y-4 shadow-2xl backdrop-blur-md">
          {/* Timeline Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-3">
            {/* Playback Controls */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={togglePlay}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-pink-600 hover:bg-pink-500 text-white shadow-lg transition"
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  if (videoRef.current) {
                    videoRef.current.currentTime = startTime;
                    setCurrentTime(startTime);
                  }
                }}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
                title="Rewind to Clip Start"
              >
                <RotateCcw className="h-4 w-4" />
              </button>

              {/* Timecode display */}
              <div className="font-mono text-xs text-slate-300 bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800">
                <span className="text-white font-bold">{currentTime.toFixed(1)}s</span> / {endTime.toFixed(1)}s
              </div>
            </div>

            {/* CapCut Editing Operations */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={handleSplitAtPlayhead}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-pink-600/20 border border-pink-500 text-pink-300 hover:bg-pink-600/40 font-bold transition"
                title="Split video clip at current scrubber timestamp"
              >
                <Scissors className="h-3.5 w-3.5" />
                <span>Split at {currentTime.toFixed(1)}s</span>
              </button>

              <button
                type="button"
                onClick={handleTrimStartToPlayhead}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold transition"
                title="Set current playhead as Clip Start"
              >
                <span>[ Trim Start</span>
              </button>

              <button
                type="button"
                onClick={handleTrimEndToPlayhead}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold transition"
                title="Set current playhead as Clip End"
              >
                <span>Trim End ]</span>
              </button>

              {/* Speed Ramp */}
              <div className="flex items-center rounded-xl border border-slate-700 bg-slate-950 p-0.5 text-[11px]">
                {[0.75, 1.0, 1.25, 1.5].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => {
                      setPlaybackSpeed(s);
                      if (videoRef.current) videoRef.current.playbackRate = s;
                    }}
                    className={`px-2 py-1 rounded-lg font-bold transition ${
                      playbackSpeed === s ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {s}x
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Visual Multi-Track Canvas */}
          <div className="space-y-2 select-none">
            {/* TRACK 1: Video Track */}
            <div className="flex items-center gap-3">
              <span className="w-20 text-[11px] font-bold text-slate-400 uppercase tracking-wider shrink-0 flex items-center gap-1">
                <Film className="h-3 w-3 text-pink-400" /> Video
              </span>
              <div
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                  const targetSec = startTime + (pct * activeDuration);
                  if (videoRef.current) {
                    videoRef.current.currentTime = targetSec;
                    setCurrentTime(targetSec);
                  }
                }}
                className="relative flex-1 h-10 rounded-xl border border-slate-700 bg-slate-950 cursor-pointer overflow-hidden group"
              >
                {/* Visual Video Block */}
                <div className="h-full bg-gradient-to-r from-pink-600/40 via-purple-600/40 to-indigo-600/40 flex items-center justify-between px-3 text-[10px] font-bold text-white/80">
                  <span>{clipTitle || "Clip Track"} ({activeDuration.toFixed(1)}s)</span>
                  <span className="font-mono text-pink-300">{framingMode}</span>
                </div>

                {/* Split Cut Markers */}
                {splitMarkers.map((marker, i) => (
                  <div
                    key={i}
                    style={{ left: `${(marker / activeDuration) * 100}%` }}
                    className="absolute inset-y-0 w-0.5 bg-yellow-400 z-10 flex items-center justify-center pointer-events-none"
                  >
                    <span className="text-[8px] bg-yellow-400 text-black px-1 rounded font-bold -translate-y-3">
                      ✂️
                    </span>
                  </div>
                ))}

                {/* Scrubber Playhead Line */}
                <div
                  style={{ left: `${Math.min(100, Math.max(0, ((currentTime - startTime) / activeDuration) * 100))}%` }}
                  className="absolute inset-y-0 w-1 bg-white shadow-2xl z-20 pointer-events-none transition-all duration-75"
                >
                  <div className="h-3 w-3 -translate-x-1 -translate-y-1 bg-white rounded-full shadow" />
                </div>
              </div>
            </div>

            {/* TRACK 2: Audio Track (Waveform Simulation) */}
            <div className="flex items-center gap-3">
              <span className="w-20 text-[11px] font-bold text-slate-400 uppercase tracking-wider shrink-0 flex items-center gap-1">
                <Volume2 className="h-3 w-3 text-emerald-400" /> Audio
              </span>
              <div className="relative flex-1 h-8 rounded-xl border border-slate-800 bg-slate-950/80 flex items-center px-2 overflow-hidden">
                <div className="w-full flex items-center gap-1 opacity-70">
                  {Array.from({ length: 48 }).map((_, i) => (
                    <div
                      key={i}
                      className="flex-1 bg-emerald-500/60 rounded-full"
                      style={{ height: `${Math.max(4, (Math.sin(i * 0.7) * 12) + 14)}px` }}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* TRACK 3: Subtitles / Captions Track */}
            <div className="flex items-center gap-3">
              <span className="w-20 text-[11px] font-bold text-slate-400 uppercase tracking-wider shrink-0 flex items-center gap-1">
                <Captions className="h-3 w-3 text-cyan-400" /> Captions
              </span>
              <div className="relative flex-1 h-8 rounded-xl border border-slate-800 bg-slate-950/80 flex items-center overflow-hidden">
                {activeSegmentsPool.map((s: any, idx: number) => {
                  const sStart = Number(s.start ?? s.start_time ?? 0);
                  const sEnd = Number(s.end ?? s.end_time ?? 0);
                  const leftPct = Math.max(0, Math.min(100, ((sStart - startTime) / activeDuration) * 100));
                  const widthPct = Math.max(2, Math.min(100 - leftPct, ((sEnd - sStart) / activeDuration) * 100));
                  return (
                    <div
                      key={s.id || idx}
                      onClick={() => {
                        if (videoRef.current) {
                          videoRef.current.currentTime = sStart;
                          setCurrentTime(sStart);
                        }
                      }}
                      style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                      className="absolute h-6 rounded bg-cyan-600/30 border border-cyan-500/40 text-[9px] font-semibold text-cyan-200 truncate px-1 flex items-center cursor-pointer hover:bg-cyan-600/50"
                      title={s.text}
                    >
                      {s.text}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

export default function EditVideoStudioPage() {
  return (
    <Suspense
      fallback={
        <DashboardLayout>
          <div className="flex h-96 items-center justify-center">
            <div className="flex items-center gap-3 text-slate-400">
              <RefreshCw className="h-6 w-6 animate-spin text-pink-500" />
              <span className="text-sm font-semibold">Loading CapCut Studio...</span>
            </div>
          </div>
        </DashboardLayout>
      }
    >
      <EditVideoStudioContent />
    </Suspense>
  );
}
