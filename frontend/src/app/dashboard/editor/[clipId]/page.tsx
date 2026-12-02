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
  Download,
  Share2,
  Calendar,
  Crop,
  Captions,
  Volume2,
  Type,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  Clock,
  ArrowRight,
  Copy,
  Check,
  RefreshCw,
  Sliders,
  FileQuestion,
  Package,
  Upload,
  Smile,
  Users,
  Languages,
  Plus,
  FileText,
  TrendingUp
} from "lucide-react";

export default function ClipEditorPage() {
  const params = useParams();
  const router = useRouter();
  const clipId = params?.clipId as string;
  const videoRef = useRef<HTMLVideoElement>(null);
  const ytIframeRef = useRef<HTMLIFrameElement>(null);
  const lastYtSyncRef = useRef<number>(0);
  const splitTopRef = useRef<HTMLVideoElement>(null);
  const splitBottomRef = useRef<HTMLVideoElement>(null);
  const blurBgRef = useRef<HTMLVideoElement>(null);

  const getVideoSrc = (c: any) => {
    if (!c?.user_id || !c?.source_video_path) return "";
    const filename = String(c.source_video_path).split(/[\\/]/).pop();
    return `/storage/uploads/${c.user_id}/${filename}`;
  };

  const [clip, setClip] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [autoDownloadAfterRender, setAutoDownloadAfterRender] = useState(false);

  // Editor configuration state
  const [title, setTitle] = useState("");
  const [startTime, setStartTime] = useState(0);
  const [endTime, setEndTime] = useState(30);
  const [aspectRatio, setAspectRatio] = useState("9:16");
  const [framingMode, setFramingMode] = useState("center");

  // Subtitle styling & positioning
  const [fontName, setFontName] = useState("Impact");
  const [fontSize, setFontSize] = useState(42);
  const [primaryColor, setPrimaryColor] = useState("#FFFFFF");
  const [highlightColor, setHighlightColor] = useState("#FFE600");
  const [outlineColor, setOutlineColor] = useState("#000000");
  const [subPosition, setSubPosition] = useState("lower_third");
  const [yOffsetPercent, setYOffsetPercent] = useState<number>(74);
  const [horizontalAlign, setHorizontalAlign] = useState<"left" | "center" | "right">("center");
  const [animationStyle, setAnimationStyle] = useState("karaoke");
  const [showBox, setShowBox] = useState(false);

  // Video playback range tracking
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLooping, setIsLooping] = useState(true);
  const [currentVideoTime, setCurrentVideoTime] = useState<number>(0);

  // Auto-Caption Generation on-demand
  const [generatingCaptions, setGeneratingCaptions] = useState(false);
  const [captionGenProgress, setCaptionGenProgress] = useState("");

  // AI Auto-Placement state
  const [analyzingAiPosition, setAnalyzingAiPosition] = useState(false);
  const [aiPlacementReason, setAiPlacementReason] = useState<string | null>(null);

  // Audio settings
  const [normalizeAudio, setNormalizeAudio] = useState(true);
  const [trimSilence, setTrimSilence] = useState(false);
  const [volume, setVolume] = useState(1.0);

  // Render state
  const [rendering, setRendering] = useState(false);
  const [renderProgress, setRenderProgress] = useState(0);
  const [renderedUrl, setRenderedUrl] = useState<string | null>(null);

  // Tab switching (Subtitles & Framing, Video Studio, Interactive Captions, AI Assistant, Thumbnail, Virality)
  const [activeTab, setActiveTab] = useState<"style" | "video_edit" | "captions" | "assistant" | "thumbnail" | "virality">("style");
  const [recalculatingVirality, setRecalculatingVirality] = useState(false);

  // In-App Video Editing Suite (CapCut alternative features)
  const [videoFilter, setVideoFilter] = useState("none");
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [progressBar, setProgressBar] = useState(false);
  const [progressBarColor, setProgressBarColor] = useState("pink");
  const [topHookBanner, setTopHookBanner] = useState("");
  const [watermarkText, setWatermarkText] = useState("");
  const [smartCaptionPlacement, setSmartCaptionPlacement] = useState(true);

  // Dynamic Manual Face Tracking Keyframes & CapCut Video Suite
  const [faceKeyframes, setFaceKeyframes] = useState<any[]>([]);
  const [cameraAnimation, setCameraAnimation] = useState<string>("none"); // none, zoom_in, punch_in
  const [transitionStyle, setTransitionStyle] = useState<string>("none"); // none, white_flash, fade_black
  const [splitCutTimes, setSplitCutTimes] = useState<number[]>([]);
  const [resumedBannerTime, setResumedBannerTime] = useState<number | null>(null);
  const [isSavingKeyframes, setIsSavingKeyframes] = useState<boolean>(false);

  // Editable Subtitle Segments state
  const [editableSegments, setEditableSegments] = useState<any[]>([]);
  const [isSavingSegments, setIsSavingSegments] = useState(false);
  const [reAnalyzingFace, setReAnalyzingFace] = useState(false);

  const getActiveFocalX = () => {
    if (faceKeyframes && faceKeyframes.length > 0) {
      const sorted = [...faceKeyframes].sort((a, b) => a.time - b.time);
      const relTime = Math.max(0, currentVideoTime - startTime);
      let active = sorted[0];
      for (const kf of sorted) {
        if (relTime >= kf.time) {
          active = kf;
        }
      }
      return active.center_x ?? 0.5;
    }
    return clip?.face_center_x ?? 0.5;
  };

  const handleVideoPreviewClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (framingMode !== "face_track") return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = Math.max(0.1, Math.min(0.9, (e.clientX - rect.left) / rect.width));
    const relTime = Math.max(0, currentVideoTime - startTime);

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

  const handleSaveKeyframes = async () => {
    setIsSavingKeyframes(true);
    try {
      await api.put(`/clips/clip/${clipId}/keyframes`, { keyframes: faceKeyframes });
      alert(`Saved ${faceKeyframes.length} camera pan keyframes successfully!`);
    } catch (err: any) {
      alert("Failed to save keyframes: " + (err.response?.data?.detail || err.message));
    } finally {
      setIsSavingKeyframes(false);
    }
  };

  const getVideoFilterCss = (preset: string) => {
    switch (preset) {
      case "cinematic": return "contrast(1.15) saturate(1.25) sepia(0.12)";
      case "vibrant": return "contrast(1.2) saturate(1.4) brightness(1.03)";
      case "moody": return "contrast(1.15) saturate(1.05) hue-rotate(-10deg)";
      case "vintage": return "contrast(1.1) saturate(0.85) sepia(0.25)";
      case "cyberpunk": return "contrast(1.3) saturate(1.5) hue-rotate(15deg)";
      default: return "none";
    }
  };

  // AI Content Assistant state
  const [aiContent, setAiContent] = useState<any>(null);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Thumbnail state
  const [extractedFrames, setExtractedFrames] = useState<any[]>([]);
  const [selectedFrameTs, setSelectedFrameTs] = useState<number | null>(null);
  const [thumbOverlayText, setThumbOverlayText] = useState("");
  const [generatedThumbUrl, setGeneratedThumbUrl] = useState<string | null>(null);

  // Creator presets & auto-emojis
  const [selectedPreset, setSelectedPreset] = useState("hormozi");
  const [autoEmojis, setAutoEmojis] = useState(true);

  // Auto B-Roll, Animated Sticker Popups & SFX Sound Effects
  const [enableBroll, setEnableBroll] = useState(true);
  const [enableStickers, setEnableStickers] = useState(true);
  const [enableSfx, setEnableSfx] = useState(true);
  const [sfxVolume, setSfxVolume] = useState(0.6);

  // Custom font upload
  const [customFonts, setCustomFonts] = useState<string[]>([]);
  const [uploadingFont, setUploadingFont] = useState(false);
  const fontInputRef = useRef<HTMLInputElement>(null);

  // Multi-platform publish package modal
  const [showPackageModal, setShowPackageModal] = useState(false);
  const [loadingPackage, setLoadingPackage] = useState(false);
  const [publishPackage, setPublishPackage] = useState<any>(null);
  const [selectedPlatformTab, setSelectedPlatformTab] = useState<string>("tiktok");

  const applyCreatorPreset = (name: string) => {
    setSelectedPreset(name);
    if (name === "hormozi") {
      setFontName("Impact");
      setFontSize(42);
      setPrimaryColor("#FFFFFF");
      setHighlightColor("#FFE600");
      setOutlineColor("#000000");
      setAnimationStyle("karaoke");
      setShowBox(false);
      setSubPosition("lower_third");
      setYOffsetPercent(74);
    } else if (name === "mrbeast") {
      setFontName("Arial Black");
      setFontSize(44);
      setPrimaryColor("#00F0FF");
      setHighlightColor("#FFE600");
      setOutlineColor("#000000");
      setAnimationStyle("bounce");
      setShowBox(false);
      setSubPosition("lower_third");
      setYOffsetPercent(72);
    } else if (name === "ali_abdaal") {
      setFontName("Playfair Display");
      setFontSize(34);
      setPrimaryColor("#F8FAFC");
      setHighlightColor("#CBD5E1");
      setOutlineColor("#0F172A");
      setAnimationStyle("minimal");
      setShowBox(true);
      setSubPosition("lower_third");
      setYOffsetPercent(80);
    } else if (name === "desi_creator") {
      setFontName("Baloo 2");
      setFontSize(40);
      setPrimaryColor("#FFFFFF");
      setHighlightColor("#FDE047");
      setOutlineColor("#000000");
      setAnimationStyle("karaoke");
      setShowBox(true);
      setSubPosition("lower_third");
      setYOffsetPercent(75);
    } else if (name === "neon") {
      setFontName("Montserrat");
      setFontSize(42);
      setPrimaryColor("#00FFFF");
      setHighlightColor("#FFFF00");
      setOutlineColor("#000000");
      setAnimationStyle("bounce");
      setShowBox(false);
      setSubPosition("lower_third");
      setYOffsetPercent(70);
    } else if (name === "red_alert") {
      setFontName("Impact");
      setFontSize(44);
      setPrimaryColor("#FFFFFF");
      setHighlightColor("#FF1E27");
      setOutlineColor("#000000");
      setAnimationStyle("bounce");
      setShowBox(true);
      setSubPosition("top");
      setYOffsetPercent(18);
    } else if (name === "submagic") {
      setFontName("Arial Black");
      setFontSize(42);
      setPrimaryColor("#00F0FF");
      setHighlightColor("#00FF66");
      setOutlineColor("#000000");
      setAnimationStyle("bounce");
      setShowBox(false);
      setSubPosition("lower_third");
      setYOffsetPercent(clip?.smart_caption_y || 74);
    } else if (name === "golden_luxury") {
      setFontName("Cinzel");
      setFontSize(38);
      setPrimaryColor("#FFFBEB");
      setHighlightColor("#F59E0B");
      setOutlineColor("#000000");
      setAnimationStyle("karaoke");
      setShowBox(true);
      setSubPosition("lower_third");
      setYOffsetPercent(78);
    } else if (name === "glitch_rebel") {
      setFontName("Bebas Neue");
      setFontSize(42);
      setPrimaryColor("#00FF66");
      setHighlightColor("#FF0055");
      setOutlineColor("#000000");
      setAnimationStyle("bounce");
      setShowBox(false);
      setSubPosition("lower_third");
      setYOffsetPercent(70);
    } else if (name === "clean_reveal") {
      setFontName("Roboto");
      setFontSize(36);
      setPrimaryColor("#FFFFFF");
      setHighlightColor("#38BDF8");
      setOutlineColor("#000000");
      setAnimationStyle("sentence");
      setShowBox(false);
      setSubPosition("lower_third");
      setYOffsetPercent(82);
    } else {
      setFontName("Arial");
      setFontSize(40);
      setPrimaryColor("#FFFFFF");
      setHighlightColor("#FACC15");
      setOutlineColor("#000000");
      setAnimationStyle("karaoke");
      setShowBox(false);
      setSubPosition("lower_third");
      setYOffsetPercent(75);
    }
  };

  const handleAiAutoPlacement = async () => {
    setAnalyzingAiPosition(true);
    try {
      const res = await api.post(`/clips/clip/${clipId}/ai-position`);
      const data = res.data;
      if (data.position) setSubPosition(data.position);
      if (data.y_offset_percent !== undefined) setYOffsetPercent(data.y_offset_percent);
      if (data.horizontal_align) setHorizontalAlign(data.horizontal_align);
      if (data.face_center_x !== undefined) {
        setClip((prev: any) => ({
          ...prev,
          face_center_x: data.face_center_x,
          face_center_y: data.face_center_y,
          smart_caption_y: data.y_offset_percent
        }));
      }
      if (data.recommended_preset && (selectedPreset === "default" || selectedPreset === "hormozi")) {
        applyCreatorPreset(data.recommended_preset);
      }
      setAiPlacementReason(data.reason);
    } catch (e) {
      alert("AI Placement analysis failed");
    } finally {
      setAnalyzingAiPosition(false);
    }
  };

  const handleSaveEditedSegments = async () => {
    setIsSavingSegments(true);
    try {
      const payload = {
        segments: editableSegments.map((s: any) => ({
          id: s.id && !String(s.id).startsWith("new-") ? s.id : null,
          start: Number(s.start ?? s.start_time ?? 0),
          end: Number(s.end ?? s.end_time ?? 0),
          text: s.text || "",
          words: s.words || []
        }))
      };
      await api.put(`/clips/clip/${clipId}/segments`, payload);
      setClip((prev: any) => ({
        ...prev,
        segments: editableSegments
      }));
      alert("✅ Subtitles saved successfully!");
    } catch (err: any) {
      alert("Failed to save subtitles: " + (err.response?.data?.detail || err.message));
    } finally {
      setIsSavingSegments(false);
    }
  };

  const handleReAnalyzeFace = async () => {
    setReAnalyzingFace(true);
    try {
      const res = await api.post(`/clips/clip/${clipId}/analyze-face`);
      const data = res.data;
      setClip((prev: any) => ({
        ...prev,
        face_center_x: data.face_center_x,
        face_center_y: data.face_center_y,
        smart_caption_y: data.smart_caption_y
      }));
      if (smartCaptionPlacement) {
        setYOffsetPercent(data.smart_caption_y);
      }
      alert(`Face detected at X=${(data.face_center_x * 100).toFixed(0)}%, Y=${(data.face_center_y * 100).toFixed(0)}%. Subtitles auto-adjusted away from face!`);
    } catch (err: any) {
      alert("Face analysis failed");
    } finally {
      setReAnalyzingFace(false);
    }
  };

  const [switchingScript, setSwitchingScript] = useState(false);

  const handleToggleScript = async () => {
    setSwitchingScript(true);
    try {
      const res = await api.post(`/clips/clip/${clipId}/transliterate`);
      if (res.data.segments) {
        setClip((prev: any) => ({
          ...prev,
          segments: res.data.segments
        }));
      }
      const scriptLabel = res.data.script === "devanagari" ? "Devanagari (हिंदी)" : "Hinglish (Latin)";
      alert(`Subtitles successfully switched to ${scriptLabel}!`);
    } catch (err: any) {
      alert(err.response?.data?.detail || "Script switching failed");
    } finally {
      setSwitchingScript(false);
    }
  };

  const handleGenerateCaptions = async () => {
    if (!clip?.project_id) return;
    setGeneratingCaptions(true);
    setCaptionGenProgress("Transcribing speech with faster-whisper...");
    try {
      await api.post(`/transcripts/${clip.project_id}/transcribe`, null, {
        params: { speed_mode: "fast" }
      });

      const interval = setInterval(async () => {
        try {
          const pRes = await api.get(`/projects/${clip.project_id}`);
          if (pRes.data.status === "transcribed") {
            clearInterval(interval);
            setCaptionGenProgress("Transcribed! Loading segments...");
            await api.post(`/clips/clip/${clipId}/resync-transcript`).catch(() => {});
            await loadClip();
            setGeneratingCaptions(false);
            setCaptionGenProgress("");
            alert("Auto-captions successfully transcribed and synchronized with video!");
          } else if (pRes.data.status === "failed") {
            clearInterval(interval);
            alert("Transcription failed: " + (pRes.data.error_message || "Unknown error"));
            setGeneratingCaptions(false);
            setCaptionGenProgress("");
          }
        } catch (e) {
          // ignore transient poll error
        }
      }, 2000);
    } catch (e: any) {
      alert("Failed to initiate transcription: " + (e.response?.data?.detail || e.message));
      setGeneratingCaptions(false);
    }
  };

  const handleFontUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || !e.target.files[0]) return;
    const file = e.target.files[0];
    const formData = new FormData();
    formData.append("file", file);
    setUploadingFont(true);
    try {
      const res = await api.post("/brand-kit/font/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      const uploadedName = res.data.font_name;
      setCustomFonts((prev) => [...prev, uploadedName]);
      setFontName(uploadedName);
      alert(`Font "${uploadedName}" uploaded successfully! Applied to subtitles.`);
    } catch (err: any) {
      alert(err.response?.data?.detail || "Font upload failed. Make sure it is a valid .ttf or .otf file.");
    } finally {
      setUploadingFont(false);
      if (fontInputRef.current) fontInputRef.current.value = "";
    }
  };

  const handleOpenPublishPackage = async () => {
    setShowPackageModal(true);
    setLoadingPackage(true);
    try {
      const res = await api.get(`/social/publish-package/${clipId}`);
      setPublishPackage(res.data.package);
    } catch (err: any) {
      alert("Failed to load multi-platform publish package.");
    } finally {
      setLoadingPackage(false);
    }
  };

  // Scheduling Modal
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [scheduledDateTime, setScheduledDateTime] = useState("");
  const [schedulePlatform, setSchedulePlatform] = useState<"youtube" | "instagram">("youtube");
  const [scheduleTitle, setScheduleTitle] = useState("");
  const [scheduleDescription, setScheduleDescription] = useState("");
  const [scheduleTags, setScheduleTags] = useState("#shorts,#viral,#trending");
  const [scheduleQuality, setScheduleQuality] = useState<"4k" | "1080p">("4k");
  const [schedulePrivacy, setSchedulePrivacy] = useState<"public" | "unlisted" | "private">("public");
  const [scheduling, setScheduling] = useState(false);
  const [generatingScheduleAi, setGeneratingScheduleAi] = useState(false);

  const loadClip = async () => {
    try {
      const res = await api.get(`/clips/clip/${clipId}`);
      const c = res.data;
      setClip(c);
      setTitle(c.title || "");
      setStartTime(c.start_time || 0);
      setEndTime(c.end_time || 30);
      setAspectRatio(c.aspect_ratio || "9:16");
      setFramingMode(c.framing_mode || "center");

      const style = c.caption_style || {};
      if (style.font_name) setFontName(style.font_name);
      if (style.font_size) setFontSize(style.font_size);
      if (style.primary_color) setPrimaryColor(style.primary_color);
      if (style.highlight_color) setHighlightColor(style.highlight_color);
      if (style.outline_color) setOutlineColor(style.outline_color);
      if (style.position) setSubPosition(style.position);
      if (style.y_offset_percent !== undefined) setYOffsetPercent(style.y_offset_percent);
      else if (style.position === "top") setYOffsetPercent(18);
      else if (style.position === "middle") setYOffsetPercent(50);
      else setYOffsetPercent(74);
      if (style.horizontal_align) setHorizontalAlign(style.horizontal_align);
      if (style.animation_style) setAnimationStyle(style.animation_style);
      if (style.show_box !== undefined) setShowBox(style.show_box);
      if (style.preset) setSelectedPreset(style.preset);

      if (style.video_filter) setVideoFilter(style.video_filter);
      if (style.playback_speed) setPlaybackSpeed(Number(style.playback_speed));
      if (style.progress_bar !== undefined) setProgressBar(style.progress_bar);
      if (style.progress_bar_color) setProgressBarColor(style.progress_bar_color);
      if (style.top_hook_banner) setTopHookBanner(style.top_hook_banner);
      if (style.watermark_text) setWatermarkText(style.watermark_text);
      if (style.smart_caption_placement !== undefined) setSmartCaptionPlacement(style.smart_caption_placement);
      if (style.camera_animation) setCameraAnimation(style.camera_animation);
      if (style.transition) setTransitionStyle(style.transition);
      if (c.face_keyframes && c.face_keyframes.length > 0) {
        setFaceKeyframes(c.face_keyframes);
      }

      if (c.segments) {
        setEditableSegments(c.segments.map((s: any) => ({ ...s })));
      }

      setThumbOverlayText(c.title || "");
      setScheduleTitle(c.title || "");

      // Claude-style Resume: Check saved position from DB or localStorage
      const localSaved = parseFloat(localStorage.getItem(`clipforge_pos_${clipId}`) || "0");
      const dbSaved = c.last_edit_position || 0;
      const targetResume = (dbSaved > c.start_time && dbSaved < c.end_time)
        ? dbSaved
        : (localSaved > c.start_time && localSaved < c.end_time ? localSaved : c.start_time);

      if (targetResume > c.start_time + 0.5) {
        setResumedBannerTime(targetResume);
        setCurrentVideoTime(targetResume);
        if (videoRef.current) {
          try {
            videoRef.current.currentTime = targetResume;
            syncMirrors(targetResume, false);
          } catch (e) {}
        }
      } else {
        setCurrentVideoTime(c.start_time || 0);
        if (videoRef.current && c.start_time !== undefined) {
          try {
            videoRef.current.currentTime = c.start_time;
            syncMirrors(c.start_time, false);
          } catch (e) {}
        }
      }

      if (c.status === "ready" && c.rendered_file_path) {
        setRenderedUrl(`/api/render/${clipId}/download`);
      } else if (c.status === "rendering" || c.status === "queued") {
        setRendering(true);
      }
    } catch (e) {
      console.error("Failed to load clip", e);
    } finally {
      setLoading(false);
    }
  };

  const syncMirrors = (time: number, isPlay: boolean) => {
    [splitTopRef, splitBottomRef, blurBgRef].forEach((ref) => {
      if (ref.current) {
        if (Math.abs(ref.current.currentTime - time) > 0.3) {
          ref.current.currentTime = time;
        }
        if (isPlay && ref.current.paused) {
          ref.current.play().catch(() => {});
        } else if (!isPlay && !ref.current.paused) {
          ref.current.pause();
        }
      }
    });
  };

  // Ensure video seeks to startTime as soon as media metadata is ready or clip boundaries update
  useEffect(() => {
    if (clip && videoRef.current && startTime !== undefined) {
      const vid = videoRef.current;
      const jumpToStart = () => {
        try {
          vid.currentTime = startTime;
          setCurrentVideoTime(startTime);
          syncMirrors(startTime, false);
        } catch (e) {}
      };
      if (vid.readyState >= 1) {
        jumpToStart();
      } else {
        vid.addEventListener("loadedmetadata", jumpToStart, { once: true });
        vid.addEventListener("canplay", jumpToStart, { once: true });
      }
    }
  }, [clip?.id, startTime]);

  useEffect(() => {
    loadClip();
  }, [clipId]);

  useEffect(() => {
    if (videoRef.current) {
      try {
        videoRef.current.playbackRate = playbackSpeed;
      } catch (e) {}
    }
  }, [playbackSpeed]);

  // Synced caption timer for YouTube iframe preview mode (when no local MP4 file_path)
  useEffect(() => {
    if (!isPlaying || !clip?.youtube_id || clip?.source_video_path) return;
    const stepMs = 100;
    const interval = setInterval(() => {
      // Only interpolate if YouTube infoDelivery hasn't reported in the last 350ms
      if (Date.now() - lastYtSyncRef.current < 350) return;
      setCurrentVideoTime((prev) => {
        const next = prev + (stepMs / 1000) * playbackSpeed;
        if (next >= endTime) {
          if (isLooping) return startTime;
          setIsPlaying(false);
          return startTime;
        }
        if (next < startTime) return startTime;
        return next;
      });
    }, stepMs);
    return () => clearInterval(interval);
  }, [isPlaying, clip?.youtube_id, clip?.source_video_path, startTime, endTime, isLooping, playbackSpeed]);

  // Listen to YouTube iframe postMessage events (play/pause/currentTime)
  useEffect(() => {
    if (!clip?.youtube_id || clip?.source_video_path) return;
    const onMessage = (event: MessageEvent) => {
      if (typeof event.data !== "string") return;
      try {
        const parsed = JSON.parse(event.data);
        if (parsed?.event === "infoDelivery" && parsed?.info) {
          if (parsed.info.playerState === 1) setIsPlaying(true);
          else if (parsed.info.playerState === 2 || parsed.info.playerState === 0 || parsed.info.playerState === 3) {
            setIsPlaying(false);
          }
          if (typeof parsed.info.currentTime === "number") {
            lastYtSyncRef.current = Date.now();
            setCurrentVideoTime(parsed.info.currentTime);
          }
        }
      } catch {}
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [clip?.youtube_id, clip?.source_video_path]);

  // Automatically resync speech segments whenever creator changes boundary numbers
  useEffect(() => {
    if (!clipId || !clip) return;
    const timer = setTimeout(() => {
      if (typeof startTime === "number" && typeof endTime === "number" && endTime > startTime) {
        api.post(`/clips/clip/${clipId}/resync-transcript`, {
          start_time: startTime,
          end_time: endTime
        }).then((res) => {
          if (res.data?.segments && Array.isArray(res.data.segments) && res.data.segments.length > 0) {
            setClip((prev: any) => ({ ...prev, segments: res.data.segments }));
            setEditableSegments(res.data.segments.map((s: any) => ({ ...s })));
          }
        }).catch(() => {});
      }
    }, 700);
    return () => clearTimeout(timer);
  }, [startTime, endTime, clipId]);

  // Polling while rendering
  useEffect(() => {
    let interval: any;
    if (rendering) {
      interval = setInterval(async () => {
        try {
          const res = await api.get(`/render/${clipId}/status`);
          setRenderProgress(res.data.progress || 0);
          if (res.data.status === "ready" || res.data.status === "completed") {
            setRendering(false);
            setRenderProgress(100);
            setRenderedUrl(`/api/render/${clipId}/download`);
            await loadClip();
            if (autoDownloadAfterRender) {
              setAutoDownloadAfterRender(false);
              setTimeout(() => {
                handleDownload();
              }, 400);
            }
          } else if (res.data.status === "failed") {
            setRendering(false);
            alert(`Rendering failed: ${res.data.error_message}`);
          }
        } catch (e) {
          // ignore transient poll error
        }
      }, 2000);
    }
    return () => clearInterval(interval);
  }, [rendering, clipId, autoDownloadAfterRender]);

  const handleSaveSettings = async (silentParam?: boolean | React.MouseEvent) => {
    const silent = silentParam === true;
    try {
      const currentPos = videoRef.current ? videoRef.current.currentTime : currentVideoTime;
      const res = await api.put(`/clips/clip/${clipId}`, {
        title,
        start_time: startTime,
        end_time: endTime,
        aspect_ratio: aspectRatio,
        framing_mode: framingMode,
        face_keyframes: faceKeyframes,
        last_edit_position: currentPos,
        caption_style: {
          display_mode: animationStyle,
          font_name: fontName,
          font_size: fontSize,
          primary_color: primaryColor,
          highlight_color: highlightColor,
          outline_color: outlineColor,
          position: subPosition,
          y_offset_percent: yOffsetPercent,
          horizontal_align: horizontalAlign,
          animation_style: animationStyle,
          show_box: showBox,
          preset: selectedPreset,
          video_filter: videoFilter,
          playback_speed: playbackSpeed,
          progress_bar: progressBar,
          progress_bar_color: progressBarColor,
          top_hook_banner: topHookBanner,
          watermark_text: watermarkText,
          smart_caption_placement: smartCaptionPlacement,
          camera_animation: cameraAnimation,
          transition: transitionStyle,
          normalize_audio: normalizeAudio,
          trim_silence: trimSilence,
          volume_multiplier: volume
        }
      });
      // Synchronize updated segments & boundaries immediately
      if (res.data?.segments) {
        setClip((prev: any) => ({
          ...prev,
          ...res.data,
          segments: res.data.segments
        }));
        setEditableSegments(res.data.segments.map((s: any) => ({ ...s })));
      }
      if (!silent) {
        alert(`Settings applied! Auto-captions synchronized for range ${startTime.toFixed(1)}s - ${endTime.toFixed(1)}s.`);
      }
      return res.data;
    } catch (e) {
      console.error("Failed to save clip settings", e);
      if (!silent) {
        alert("Failed to save clip settings");
      }
      throw e;
    }
  };

  const [resyncingCaptions, setResyncingCaptions] = useState(false);

  const handleResyncCaptions = async (startParam?: number | React.MouseEvent, customEnd?: number) => {
    setResyncingCaptions(true);
    try {
      const sStart = typeof startParam === "number" ? startParam : startTime;
      const sEnd = typeof customEnd === "number" ? customEnd : endTime;
      const res = await api.post(`/clips/clip/${clipId}/resync-transcript`, {
        start_time: sStart,
        end_time: sEnd
      });
      if (res.data?.segments) {
        setClip((prev: any) => ({
          ...prev,
          start_time: res.data.start_time ?? sStart,
          end_time: res.data.end_time ?? sEnd,
          duration: Math.round((res.data.end_time ?? sEnd) - (res.data.start_time ?? sStart)),
          segments: res.data.segments
        }));
        setEditableSegments(res.data.segments.map((s: any) => ({ ...s })));
        if (typeof startParam !== "number") {
          alert(`Synchronized ${res.data.segments.length} subtitle segments for boundaries ${sStart.toFixed(1)}s - ${sEnd.toFixed(1)}s!`);
        }
      }
    } catch (err: any) {
      if (typeof startParam !== "number") {
        alert("Failed to resync captions: " + (err.response?.data?.detail || err.message));
      }
    } finally {
      setResyncingCaptions(false);
    }
  };

  const [exportingSubFormat, setExportingSubFormat] = useState<string | null>(null);
  const [showSubExportMenu, setShowSubExportMenu] = useState(false);
  const [downloadQuality, setDownloadQuality] = useState<string>("1080p");
  const [enhanceQuality, setEnhanceQuality] = useState<boolean>(true);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      // Save settings quickly (max 2s wait) so download starts immediately
      await Promise.race([
        handleSaveSettings(true).catch(() => {}),
        new Promise((r) => setTimeout(r, 2000)),
      ]);
      const token = typeof window !== "undefined" ? localStorage.getItem("clipforge_token") || "" : "";
      const safeTitle = (title || "clip").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "_") || "clip";
      const params = new URLSearchParams({
        quality: downloadQuality,
        enhance: enhanceQuality ? "1" : "0",
        start: String(startTime),
        end: String(endTime),
      });
      if (clip?.youtube_id) params.set("ytId", String(clip.youtube_id));
      if (token) params.set("token", token);
      const dlUrl = `/api/render/${encodeURIComponent(clipId)}/download?${params.toString()}`;
      const a = document.createElement("a");
      a.href = dlUrl;
      a.download = `${safeTitle}_${downloadQuality}${enhanceQuality ? "_enhanced" : ""}.mp4`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err: any) {
      alert("Download failed: " + (err?.message || "Unknown error"));
    } finally {
      setTimeout(() => setDownloading(false), 1500);
    }
  };

  const handleExportSubtitle = async (fmt: "srt" | "vtt" | "ass" | "txt" | "json") => {
    setExportingSubFormat(fmt);
    setShowSubExportMenu(false);
    try {
      const res = await api.get(`/clips/clip/${clipId}/export/${fmt}`, { responseType: "blob" });
      const blobUrl = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement("a");
      a.href = blobUrl;
      const safeTitle = (title || "clip").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "_") || "clip";
      a.download = `${safeTitle}.${fmt}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(blobUrl);
    } catch (err: any) {
      alert(`Export ${fmt.toUpperCase()} failed: ` + (err.response?.data?.detail || err.message));
    } finally {
      setExportingSubFormat(null);
    }
  };

  const handleOpenScheduleModal = () => {
    if (!scheduledDateTime) {
      const now = new Date();
      // Default to 15 minutes from now so creators can easily test auto-upload
      now.setMinutes(now.getMinutes() + 15);
      const localIso = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
      setScheduledDateTime(localIso);
    }
    if (!scheduleTitle) {
      setScheduleTitle(title);
    }
    if (!scheduleDescription) {
      setScheduleDescription(`Watch this highlight on ${title}. #Shorts #Viral #Trending`);
    }
    setShowScheduleModal(true);
  };

  const handleGenerateScheduleAi = async () => {
    setGeneratingScheduleAi(true);
    try {
      const res = await api.post(`/assistant/${clipId}/generate`);
      const data = res.data;
      if (data) {
        if (data.titles && data.titles.length > 0) {
          setScheduleTitle(data.titles[0]);
        }
        if (data.description) {
          setScheduleDescription(data.description);
        }
        if (data.hashtags && data.hashtags.length > 0) {
          setScheduleTags(data.hashtags.join(","));
        }
      }
    } catch (e: any) {
      alert("Failed to auto-generate YouTube metadata with AI: " + (e.response?.data?.detail || e.message));
    } finally {
      setGeneratingScheduleAi(false);
    }
  };

  const handleStartRender = async () => {
    await handleSaveSettings();
    setRendering(true);
    setRenderProgress(10);
    try {
      await api.post(`/render/${clipId}`, {
        burn_subtitles: true,
        auto_emojis: autoEmojis,
        display_mode: animationStyle,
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
        transition: transitionStyle,
        enable_stickers: enableStickers,
        enable_broll: enableBroll,
        enable_sfx: enableSfx,
        sfx_volume: sfxVolume
      });
    } catch (e: any) {
      alert(e.response?.data?.detail || "Render initialization failed");
      setRendering(false);
    }
  };

  const handleGenerateAiMetadata = async () => {
    setGeneratingAi(true);
    try {
      const res = await api.post(`/assistant/${clipId}/generate`);
      setAiContent(res.data);
    } catch (e: any) {
      alert("Failed to generate AI content");
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleExtractFrames = async () => {
    try {
      const res = await api.post(`/thumbnails/${clipId}/extract-frames`, {});
      setExtractedFrames(res.data.frames || []);
      if (res.data.frames?.length > 0) {
        setSelectedFrameTs(res.data.frames[0].timestamp);
      }
    } catch (e) {
      alert("Failed to extract video frames for thumbnail");
    }
  };

  const handleGenerateThumbnail = async () => {
    if (selectedFrameTs === null) {
      alert("Please extract and select a video frame first");
      return;
    }
    try {
      const res = await api.post(`/thumbnails/${clipId}/generate`, {
        timestamp: selectedFrameTs,
        overlay_text: thumbOverlayText,
        aspect_ratio: aspectRatio === "16:9" ? "16:9" : "9:16"
      });
      setGeneratedThumbUrl(`${res.data.thumbnail_url}`);
    } catch (e) {
      alert("Failed to generate thumbnail");
    }
  };

  const handleRecalculateViralScore = async () => {
    setRecalculatingVirality(true);
    try {
      const res = await api.post(`/clips/clip/${clipId}/recalculate-viral-score`, {});
      setClip((prev: any) => ({
        ...prev,
        viral_score: res.data.viral_score,
        score_breakdown: res.data.score_breakdown,
        retention_curve: res.data.retention_curve,
        assessment: res.data.assessment,
        reason: res.data.reason
      }));
      alert(`AI Virality Score recalculated: ${res.data.viral_score}/100!`);
    } catch (e: any) {
      alert(e?.response?.data?.detail || "Recalculation failed");
    } finally {
      setRecalculatingVirality(false);
    }
  };

  const handleSchedulePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scheduledDateTime) {
      alert("Please select a date and time to schedule publishing");
      return;
    }
    setScheduling(true);
    try {
      await api.post("/social/schedule", {
        clip_id: clipId,
        platform: schedulePlatform,
        title: scheduleTitle,
        description: scheduleDescription || `Watch this highlight on ${title}. #${schedulePlatform === "youtube" ? "shorts" : "reels"}`,
        tags: scheduleTags,
        scheduled_time: scheduledDateTime,
        quality: scheduleQuality,
        privacy: schedulePrivacy
      });
      setShowScheduleModal(false);
      alert(`Post scheduled successfully to ${schedulePlatform === "youtube" ? "YouTube Shorts" : "Instagram Reels"} in 4K Ultra HD! View it in your Content Calendar.`);
      router.push("/dashboard/calendar");
    } catch (e: any) {
      alert(e.response?.data?.detail || "Scheduling failed");
    } finally {
      setScheduling(false);
    }
  };

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  if (loading || !clip) {
    return (
      <DashboardLayout>
        <div className="py-24 text-center text-slate-400">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent mx-auto mb-3" />
          <p className="text-sm font-medium">Loading Clip Studio...</p>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Link href={`/dashboard/projects/${clip.project_id}`} className="text-xs text-indigo-400 hover:underline">
                &larr; Back to Project
              </Link>
              <span className="text-slate-600">&bull;</span>
              <span className="text-xs text-slate-400 font-mono">Clip Editor</span>
            </div>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="text-lg sm:text-2xl font-extrabold text-white bg-transparent border-b border-transparent hover:border-slate-700 focus:border-indigo-500 outline-none w-full max-w-full sm:max-w-xl"
            />
            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setActiveTab("virality")}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-extrabold text-xs hover:bg-emerald-500/25 transition cursor-pointer"
                title="View Opus Clip Retention Analysis"
              >
                <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
                <span>Opus Viral Score: {clip?.viral_score || 85}/100</span>
                <span className="px-1.5 py-0.2 rounded bg-emerald-500/20 text-[10px] font-black">{clip?.assessment?.grade || "A+"}</span>
                <span className="text-[10px] text-slate-400 font-normal ml-1">&bull; Retention Curve &rarr;</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleOpenPublishPackage}
              className="inline-flex items-center gap-1.5 rounded-xl border border-pink-500/40 bg-pink-500/10 px-3.5 py-2 text-xs font-semibold text-pink-300 hover:bg-pink-500/20 transition"
              title="Copy customized payloads for TikTok, Instagram Reels, LinkedIn, Twitter/X, and Shorts"
            >
              <Package className="h-4 w-4 text-pink-400" />
              <span>Multi-Platform Copy</span>
            </button>

            <div className="inline-flex items-center rounded-xl border border-emerald-500/40 bg-emerald-500/10 overflow-hidden">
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
                title="AI HD Quality Enhancement (Denoise, Sharpen, Color Boost & Lanczos Upscale)"
              >
                ✨ Enhance {enhanceQuality ? "ON" : "OFF"}
              </button>
              <button
                onClick={handleDownload}
                disabled={downloading}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 transition disabled:opacity-50"
                title="Download clipped MP4 video in selected quality"
              >
                <Download className={`h-4 w-4 ${downloading ? "animate-bounce" : "text-emerald-400"}`} />
                <span>{downloading ? "Preparing..." : "Download MP4"}</span>
              </button>
            </div>

            {/* Subtitles Export Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowSubExportMenu(!showSubExportMenu)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition"
              >
                <FileText className="h-4 w-4 text-indigo-400" />
                <span>Subtitles</span>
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

            <button
              onClick={handleOpenScheduleModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-pink-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-pink-500 transition shadow-md shadow-pink-600/20"
              title="Schedule to YouTube Shorts"
            >
              <Calendar className="h-4 w-4" />
              <span>Schedule to YouTube Shorts</span>
            </button>

            <button
              onClick={handleStartRender}
              disabled={rendering}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-pink-600 px-5 py-2 text-xs font-bold text-white shadow-md hover:from-indigo-500 hover:to-pink-500 transition disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              <span>{rendering ? `Rendering (${renderProgress}%)` : "Render Final Video"}</span>
            </button>
          </div>
        </div>

        {/* 2-Column Editor Layout: Left video stays pinned, Right panel scrolls independently */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:items-start">
          {/* Left: Video Preview & Timeline (6 cols) */}
          <div className="lg:col-span-6 space-y-4 lg:sticky lg:top-0 lg:max-h-[calc(100vh-8.5rem)] lg:overflow-y-auto lg:pr-1">
            {/* Warning & Auto-Caption Trigger if not yet transcribed */}
            {(!clip.segments || clip.segments.length === 0) ? (
              <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-amber-400 shrink-0" />
                  <span className="text-amber-200 font-medium">
                    No speech captions generated yet for this video.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleGenerateCaptions}
                  disabled={generatingCaptions}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-bold shadow transition disabled:opacity-50 shrink-0 flex items-center justify-center gap-1.5"
                >
                  {generatingCaptions ? (
                    <>
                      <div className="h-3 w-3 animate-spin rounded-full border-2 border-black border-t-transparent" />
                      <span>{captionGenProgress || "Transcribing..."}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>⚡ Generate Auto-Captions</span>
                    </>
                  )}
                </button>
              </div>
            ) : (
              <div className="p-2.5 rounded-xl border border-slate-800 bg-slate-900/90 flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-400 font-medium flex items-center gap-1.5">
                  <Languages className="h-3.5 w-3.5 text-pink-400" />
                  <span>Script Switcher:</span>
                </span>
                <button
                  type="button"
                  onClick={handleToggleScript}
                  disabled={switchingScript}
                  title="Toggle Hindi Devanagari script to Latin Hinglish phonetics"
                  className="px-3 py-1.5 rounded-lg bg-pink-600/20 border border-pink-500/40 text-[11px] font-bold text-pink-300 hover:bg-pink-600/30 transition disabled:opacity-50 flex items-center gap-1.5"
                >
                  <span>🔤</span>
                  <span>{switchingScript ? "Switching Script..." : "Script Switcher (Devanagari ⇄ Hinglish)"}</span>
                </button>
              </div>
            )}

            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 flex flex-col items-center justify-center">
              {/* Aspect Ratio Sizing Simulator */}
              <div
                className={`relative bg-black rounded-2xl overflow-hidden shadow-2xl border border-slate-800 flex items-center justify-center transition-all max-w-full ${
                  aspectRatio === "9:16"
                    ? "w-[270px] h-[480px] max-h-[70vh]"
                    : aspectRatio === "1:1"
                    ? "w-[360px] max-w-full aspect-square"
                    : aspectRatio === "4:5"
                    ? "w-[300px] max-w-full aspect-[4/5]"
                    : "w-full aspect-video"
                }`}
              >
                {/* Framing Simulation Layer */}
                {clip?.youtube_id && !clip?.source_video_path ? (
                  <div className="relative w-full h-full flex items-center justify-center bg-black overflow-hidden">
                    {framingMode === "blur_fill" && aspectRatio === "9:16" ? (
                      <>
                        <div className="absolute inset-0 bg-gradient-to-b from-slate-900 via-indigo-950/80 to-slate-900 blur-xl scale-110 pointer-events-none" />
                        <div className="relative z-10 w-full aspect-video shadow-2xl border-y border-white/15">
                          <iframe
                            ref={ytIframeRef}
                            key={`${clip.youtube_id}-blur-${aspectRatio}`}
                            src={`https://www.youtube.com/embed/${clip.youtube_id}?start=${Math.max(0, Math.floor(startTime))}&end=${Math.max(1, Math.ceil(endTime))}&enablejsapi=1&rel=0`}
                            title={clip.title || "Clip preview"}
                            className="w-full h-full border-0"
                            onLoad={() => {
                              ytIframeRef.current?.contentWindow?.postMessage(JSON.stringify({ event: "listening" }), "*");
                            }}
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                          />
                        </div>
                        <div className="absolute top-2 left-2 z-20 px-2 py-0.5 rounded-md bg-black/70 border border-white/20 text-[9px] font-bold text-indigo-300 pointer-events-none">
                          Blurred Fill 9:16
                        </div>
                      </>
                    ) : framingMode === "split_screen" && aspectRatio === "9:16" ? (
                      <div className="w-full h-full flex flex-col divide-y-2 divide-white/50">
                        <div className="w-full h-1/2 relative overflow-hidden bg-slate-950">
                          <iframe
                            ref={ytIframeRef}
                            key={`${clip.youtube_id}-split-${aspectRatio}`}
                            src={`https://www.youtube.com/embed/${clip.youtube_id}?start=${Math.max(0, Math.floor(startTime))}&end=${Math.max(1, Math.ceil(endTime))}&enablejsapi=1&rel=0`}
                            title={clip.title || "Speaker 1"}
                            className="w-[140%] h-full -ml-[20%] border-0"
                            onLoad={() => {
                              ytIframeRef.current?.contentWindow?.postMessage(JSON.stringify({ event: "listening" }), "*");
                            }}
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                          />
                          <div className="absolute top-2 left-2 z-20 px-2 py-0.5 rounded-md bg-black/70 border border-white/20 text-[9px] font-bold text-white pointer-events-none">
                            Speaker 1 (Top)
                          </div>
                        </div>
                        <div className="w-full h-1/2 relative overflow-hidden bg-slate-950 flex items-center justify-center">
                          <iframe
                            src={`https://www.youtube.com/embed/${clip.youtube_id}?start=${Math.max(0, Math.floor(startTime))}&end=${Math.max(1, Math.ceil(endTime))}&mute=1&rel=0`}
                            title={clip.title || "Speaker 2"}
                            className="w-[140%] h-full ml-[20%] border-0 opacity-90"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                          />
                          <div className="absolute bottom-2 left-2 z-20 px-2 py-0.5 rounded-md bg-black/70 border border-white/20 text-[9px] font-bold text-white pointer-events-none">
                            Speaker 2 (Bottom)
                          </div>
                        </div>
                      </div>
                    ) : (
                      <>
                        <iframe
                          ref={ytIframeRef}
                          key={`${clip.youtube_id}-${framingMode}-${aspectRatio}`}
                          src={`https://www.youtube.com/embed/${clip.youtube_id}?start=${Math.max(0, Math.floor(startTime))}&end=${Math.max(1, Math.ceil(endTime))}&enablejsapi=1&rel=0`}
                          title={clip.title || "Clip preview"}
                          className="w-full h-full border-0 transition-transform duration-300"
                          style={{
                            transform:
                              framingMode === "face_track" && aspectRatio === "9:16"
                                ? "scale(1.65)"
                                : framingMode === "center" && aspectRatio === "9:16"
                                ? "scale(1.35)"
                                : "none",
                            filter: getVideoFilterCss(videoFilter),
                          }}
                          onLoad={() => {
                            ytIframeRef.current?.contentWindow?.postMessage(JSON.stringify({ event: "listening" }), "*");
                          }}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                        {framingMode === "face_track" && aspectRatio === "9:16" && (
                          <div className="absolute top-2 left-2 z-20 px-2.5 py-1 rounded-full bg-indigo-600/90 border border-indigo-400/40 text-[9px] font-bold text-white flex items-center gap-1.5 shadow-lg pointer-events-none">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                            <span>AI Face Track Active</span>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                ) : framingMode === "split_screen" && aspectRatio === "9:16" ? (
                  <div className="w-full h-full flex flex-col relative select-none">
                    {/* Top Speaker: Left half of frame */}
                    <div className="w-full h-1/2 overflow-hidden relative border-b-2 border-white/60 bg-slate-950">
                      <video
                        ref={splitTopRef}
                        src={getVideoSrc(clip)}
                        muted
                        playsInline
                        className="absolute inset-0 w-[200%] h-full max-w-none object-cover object-left pointer-events-none"
                      />
                      <div className="absolute top-2 left-2 z-20 px-2 py-0.5 rounded-md bg-black/70 border border-white/20 text-[9px] font-bold text-white flex items-center gap-1 shadow">
                        <Users className="h-2.5 w-2.5 text-pink-400" />
                        <span>Speaker 1 (Left)</span>
                      </div>
                    </div>
                    {/* Bottom Speaker: Right half of frame */}
                    <div className="w-full h-1/2 overflow-hidden relative bg-slate-950">
                      <video
                        ref={splitBottomRef}
                        src={getVideoSrc(clip)}
                        muted
                        playsInline
                        className="absolute inset-0 w-[200%] h-full max-w-none object-cover object-right pointer-events-none"
                      />
                      <div className="absolute bottom-2 left-2 z-20 px-2 py-0.5 rounded-md bg-black/70 border border-white/20 text-[9px] font-bold text-white flex items-center gap-1 shadow">
                        <Users className="h-2.5 w-2.5 text-indigo-400" />
                        <span>Speaker 2 (Right)</span>
                      </div>
                    </div>
                    {/* Hidden Master Video for audio and time tracking */}
                    <video
                      ref={videoRef}
                      src={getVideoSrc(clip)}
                      controls
                      onLoadedMetadata={(e) => {
                        if (startTime > 0) {
                          e.currentTarget.currentTime = startTime;
                          setCurrentVideoTime(startTime);
                          syncMirrors(startTime, false);
                        }
                      }}
                      onLoadedData={(e) => {
                        if (startTime > 0) {
                          e.currentTarget.currentTime = startTime;
                          setCurrentVideoTime(startTime);
                          syncMirrors(startTime, false);
                        }
                      }}
                      onTimeUpdate={(e) => {
                        const curr = e.currentTarget.currentTime;
                        setCurrentVideoTime(curr);
                        syncMirrors(curr, !e.currentTarget.paused);
                        if (curr >= endTime) {
                          if (isLooping) {
                            e.currentTarget.currentTime = startTime;
                            syncMirrors(startTime, true);
                            e.currentTarget.play().catch(() => {});
                          } else {
                            e.currentTarget.pause();
                            e.currentTarget.currentTime = startTime;
                            syncMirrors(startTime, false);
                            setIsPlaying(false);
                          }
                        } else if (curr < startTime - 1.0) {
                          e.currentTarget.currentTime = startTime;
                          syncMirrors(startTime, !e.currentTarget.paused);
                        }
                      }}
                      onPlay={(e) => {
                        setIsPlaying(true);
                        if (e.currentTarget.currentTime < startTime || e.currentTarget.currentTime >= endTime) {
                          e.currentTarget.currentTime = startTime;
                          setCurrentVideoTime(startTime);
                        }
                        syncMirrors(e.currentTarget.currentTime, true);
                      }}
                      onPause={() => {
                        setIsPlaying(false);
                        syncMirrors(currentVideoTime, false);
                      }}
                      className="opacity-0 absolute inset-0 pointer-events-auto w-full h-full"
                    />
                  </div>
                ) : framingMode === "blur_fill" && aspectRatio === "9:16" ? (
                  <div className="w-full h-full relative overflow-hidden flex items-center justify-center bg-black">
                    {/* Blurred background fill */}
                    <video
                      ref={blurBgRef}
                      src={getVideoSrc(clip)}
                      muted
                      playsInline
                      className="absolute inset-0 w-full h-full object-cover blur-2xl scale-125 opacity-70 pointer-events-none"
                    />
                    {/* Centered video */}
                    <video
                      ref={videoRef}
                      src={getVideoSrc(clip)}
                      controls
                      onLoadedMetadata={(e) => {
                        if (startTime > 0) {
                          e.currentTarget.currentTime = startTime;
                          setCurrentVideoTime(startTime);
                          syncMirrors(startTime, false);
                        }
                      }}
                      onLoadedData={(e) => {
                        if (startTime > 0) {
                          e.currentTarget.currentTime = startTime;
                          setCurrentVideoTime(startTime);
                          syncMirrors(startTime, false);
                        }
                      }}
                      onTimeUpdate={(e) => {
                        const curr = e.currentTarget.currentTime;
                        setCurrentVideoTime(curr);
                        syncMirrors(curr, !e.currentTarget.paused);
                        if (curr >= endTime) {
                          if (isLooping) {
                            e.currentTarget.currentTime = startTime;
                            syncMirrors(startTime, true);
                            e.currentTarget.play().catch(() => {});
                          } else {
                            e.currentTarget.pause();
                            e.currentTarget.currentTime = startTime;
                            syncMirrors(startTime, false);
                            setIsPlaying(false);
                          }
                        } else if (curr < startTime - 1.0) {
                          e.currentTarget.currentTime = startTime;
                          syncMirrors(startTime, !e.currentTarget.paused);
                        }
                      }}
                      onPlay={(e) => {
                        setIsPlaying(true);
                        if (e.currentTarget.currentTime < startTime || e.currentTarget.currentTime >= endTime) {
                          e.currentTarget.currentTime = startTime;
                          setCurrentVideoTime(startTime);
                        }
                        syncMirrors(e.currentTarget.currentTime, true);
                      }}
                      onPause={() => {
                        setIsPlaying(false);
                        syncMirrors(currentVideoTime, false);
                      }}
                      className="relative z-10 w-full max-h-full object-contain shadow-2xl"
                    />
                    <div className="absolute top-2 left-2 z-20 px-2 py-0.5 rounded-md bg-black/60 border border-white/20 text-[9px] font-bold text-white shadow">
                      Blurred Fill Active
                    </div>
                  </div>
                ) : framingMode === "face_track" && aspectRatio === "9:16" ? (
                  <div
                    onClick={handleVideoPreviewClick}
                    title="Click anywhere horizontally to pan camera focus to this speaker/face"
                    className="w-full h-full relative overflow-hidden bg-black flex items-center justify-center cursor-crosshair group/preview"
                  >
                    <video
                      ref={videoRef}
                      src={getVideoSrc(clip)}
                      controls
                      onLoadedMetadata={(e) => {
                        const localSaved = parseFloat(localStorage.getItem(`clipforge_pos_${clipId}`) || "0");
                        const dbSaved = clip.last_edit_position || 0;
                        const pos = (dbSaved > startTime && dbSaved < endTime) ? dbSaved : (localSaved > startTime && localSaved < endTime ? localSaved : startTime);
                        if (pos > 0) {
                          e.currentTarget.currentTime = pos;
                          setCurrentVideoTime(pos);
                          syncMirrors(pos, false);
                        }
                      }}
                      onLoadedData={(e) => {
                        const localSaved = parseFloat(localStorage.getItem(`clipforge_pos_${clipId}`) || "0");
                        const dbSaved = clip.last_edit_position || 0;
                        const pos = (dbSaved > startTime && dbSaved < endTime) ? dbSaved : (localSaved > startTime && localSaved < endTime ? localSaved : startTime);
                        if (pos > 0) {
                          e.currentTarget.currentTime = pos;
                          setCurrentVideoTime(pos);
                          syncMirrors(pos, false);
                        }
                      }}
                      onTimeUpdate={(e) => {
                        const curr = e.currentTarget.currentTime;
                        setCurrentVideoTime(curr);
                        syncMirrors(curr, !e.currentTarget.paused);
                        localStorage.setItem(`clipforge_pos_${clipId}`, String(curr));
                        if (curr >= endTime) {
                          if (isLooping) {
                            e.currentTarget.currentTime = startTime;
                            syncMirrors(startTime, true);
                            e.currentTarget.play().catch(() => {});
                          } else {
                            e.currentTarget.pause();
                            e.currentTarget.currentTime = startTime;
                            syncMirrors(startTime, false);
                            setIsPlaying(false);
                          }
                        } else if (curr < startTime - 1.0) {
                          e.currentTarget.currentTime = startTime;
                          syncMirrors(startTime, !e.currentTarget.paused);
                        }
                      }}
                      onPlay={(e) => {
                        setIsPlaying(true);
                        if (e.currentTarget.currentTime < startTime || e.currentTarget.currentTime >= endTime) {
                          e.currentTarget.currentTime = startTime;
                          setCurrentVideoTime(startTime);
                        }
                        syncMirrors(e.currentTarget.currentTime, true);
                      }}
                      onPause={() => {
                        setIsPlaying(false);
                        syncMirrors(currentVideoTime, false);
                        localStorage.setItem(`clipforge_pos_${clipId}`, String(currentVideoTime));
                        api.put(`/clips/clip/${clipId}/session`, {
                          last_edit_position: Number(Number(currentVideoTime || 0).toFixed(1)),
                          face_keyframes: faceKeyframes,
                          caption_style: { preset: selectedPreset, video_filter: videoFilter }
                        }).catch(() => {});
                      }}
                      className="w-full h-full object-cover transition-all"
                      style={{
                        objectPosition: `${(Number(getActiveFocalX() || 0.5) * 100).toFixed(1)}% ${((Number(clip?.face_center_y ?? 0.35)) * 100).toFixed(1)}%`,
                        filter: getVideoFilterCss(videoFilter),
                        transform: cameraAnimation === "zoom_in"
                          ? `scale(${1 + 0.12 * Math.min(1, Math.max(0, (currentVideoTime - startTime) / Math.max(1, endTime - startTime)))})`
                          : cameraAnimation === "punch_in" && (currentVideoTime - startTime) < 1.8
                          ? "scale(1.15)"
                          : "none",
                        transition: "transform 0.15s ease-out, object-position 0.25s ease-out"
                      }}
                    />
                    <div className="absolute top-2 left-2 z-20 px-2.5 py-1 rounded-full bg-indigo-600/90 border border-indigo-400/40 text-[9px] font-bold text-white flex items-center gap-1.5 shadow-lg backdrop-blur-md pointer-events-none">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      <span>Face Pan: {(Number(getActiveFocalX() || 0.5) * 100).toFixed(0)}% X {faceKeyframes.length > 0 ? `(${faceKeyframes.length} keyframes)` : "(Click video to pan)"}</span>
                    </div>

                    {/* Opening Transitions Preview */}
                    {transitionStyle === "white_flash" && (currentVideoTime - startTime) < 0.35 && (
                      <div
                        className="absolute inset-0 bg-white pointer-events-none z-30 transition-opacity duration-300"
                        style={{ opacity: Math.max(0, 1 - (currentVideoTime - startTime) / 0.35) }}
                      />
                    )}
                    {transitionStyle === "fade_black" && (currentVideoTime - startTime) < 0.45 && (
                      <div
                        className="absolute inset-0 bg-black pointer-events-none z-30 transition-opacity duration-300"
                        style={{ opacity: Math.max(0, 1 - (currentVideoTime - startTime) / 0.45) }}
                      />
                    )}

                    {/* Claude-style Resume notification pill */}
                    {resumedBannerTime !== null && (
                      <div className="absolute top-3 inset-x-4 z-40 flex justify-center pointer-events-auto">
                        <div className="px-3.5 py-1.5 rounded-full bg-indigo-600/95 border border-indigo-400/50 text-white text-[11px] font-bold flex items-center gap-2 shadow-2xl backdrop-blur-md">
                          <span>📍 Resumed at {Number(resumedBannerTime || 0).toFixed(1)}s</span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              if (videoRef.current) {
                                videoRef.current.currentTime = startTime;
                                setCurrentVideoTime(startTime);
                                syncMirrors(startTime, false);
                                setResumedBannerTime(null);
                                localStorage.setItem(`clipforge_pos_${clipId}`, String(startTime));
                              }
                            }}
                            className="rounded bg-black/40 hover:bg-black/60 px-2 py-0.5 text-[10px] text-indigo-200 hover:text-white transition"
                          >
                            Restart (0:00)
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : clip?.youtube_id && !clip?.source_video_path ? (
                  <div className="relative w-full h-full flex items-center justify-center bg-black overflow-hidden">
                    {framingMode === "blur_background" ? (
                      <>
                        <div className="absolute inset-0 bg-gradient-to-b from-slate-900 via-indigo-950/70 to-slate-900 blur-xl scale-110 pointer-events-none" />
                        <div className="relative z-10 w-full aspect-video">
                          <iframe
                            key={`${clip.youtube_id}-${Math.floor(startTime)}-${isPlaying ? "play" : "pause"}`}
                            src={`https://www.youtube.com/embed/${clip.youtube_id}?start=${Math.max(0, Math.floor(startTime))}&end=${Math.max(1, Math.ceil(endTime))}&autoplay=${isPlaying ? 1 : 0}&enablejsapi=1&rel=0`}
                            title={clip.title || "Clip preview"}
                            className="w-full h-full border-0"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                          />
                        </div>
                      </>
                    ) : framingMode === "dual_split" ? (
                      <div className="w-full h-full flex flex-col divide-y divide-slate-800">
                        <div className="flex-1 relative overflow-hidden">
                          <iframe
                            key={`${clip.youtube_id}-top-${Math.floor(startTime)}-${isPlaying ? "play" : "pause"}`}
                            src={`https://www.youtube.com/embed/${clip.youtube_id}?start=${Math.max(0, Math.floor(startTime))}&end=${Math.max(1, Math.ceil(endTime))}&autoplay=${isPlaying ? 1 : 0}&enablejsapi=1&rel=0`}
                            title={clip.title || "Clip preview top"}
                            className="w-full h-full border-0 scale-125"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                          />
                        </div>
                        <div className="flex-1 relative overflow-hidden bg-slate-900 flex items-center justify-center text-[11px] text-slate-400">
                          <span>Dual Split View ({framingMode})</span>
                        </div>
                      </div>
                    ) : (
                      <iframe
                        key={`${clip.youtube_id}-${Math.floor(startTime)}-${isPlaying ? "play" : "pause"}`}
                        src={`https://www.youtube.com/embed/${clip.youtube_id}?start=${Math.max(0, Math.floor(startTime))}&end=${Math.max(1, Math.ceil(endTime))}&autoplay=${isPlaying ? 1 : 0}&enablejsapi=1&rel=0`}
                        title={clip.title || "Clip preview"}
                        className="w-full h-full border-0"
                        style={{
                          transform: framingMode === "speaker_focus" ? "scale(1.25)" : "none",
                          filter: getVideoFilterCss(videoFilter),
                        }}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    )}
                  </div>
                ) : (
                  <video
                    ref={videoRef}
                    src={getVideoSrc(clip)}
                    controls
                    onLoadedMetadata={(e) => {
                      if (startTime > 0) {
                        e.currentTarget.currentTime = startTime;
                        setCurrentVideoTime(startTime);
                        syncMirrors(startTime, false);
                      }
                    }}
                    onLoadedData={(e) => {
                      if (startTime > 0) {
                        e.currentTarget.currentTime = startTime;
                        setCurrentVideoTime(startTime);
                        syncMirrors(startTime, false);
                      }
                    }}
                    onTimeUpdate={(e) => {
                      const curr = e.currentTarget.currentTime;
                      setCurrentVideoTime(curr);
                      syncMirrors(curr, !e.currentTarget.paused);
                      if (curr >= endTime) {
                        if (isLooping) {
                          e.currentTarget.currentTime = startTime;
                          syncMirrors(startTime, true);
                          e.currentTarget.play().catch(() => {});
                        } else {
                          e.currentTarget.pause();
                          e.currentTarget.currentTime = startTime;
                          syncMirrors(startTime, false);
                          setIsPlaying(false);
                        }
                      } else if (curr < startTime - 1.0) {
                        e.currentTarget.currentTime = startTime;
                        syncMirrors(startTime, !e.currentTarget.paused);
                      }
                    }}
                    onPlay={(e) => {
                      setIsPlaying(true);
                      if (e.currentTarget.currentTime < startTime || e.currentTarget.currentTime >= endTime) {
                        e.currentTarget.currentTime = startTime;
                        setCurrentVideoTime(startTime);
                      }
                      syncMirrors(e.currentTarget.currentTime, true);
                    }}
                    onPause={() => {
                      setIsPlaying(false);
                      syncMirrors(currentVideoTime, false);
                    }}
                    className="w-full h-full object-cover object-center"
                    style={{ filter: getVideoFilterCss(videoFilter) }}
                  />
                )}

                {/* Top Hook Headline Banner Overlay */}
                {topHookBanner && (
                  <div className="absolute top-3 inset-x-3 z-30 flex justify-center pointer-events-none">
                    <div className="px-3.5 py-1.5 rounded-xl bg-black/85 border border-white/20 text-white font-black text-[11px] shadow-2xl backdrop-blur-md uppercase tracking-wider text-center max-w-[92%] leading-tight">
                      {topHookBanner}
                    </div>
                  </div>
                )}

                {/* Creator Watermark Overlay */}
                {watermarkText && (
                  <div className="absolute bottom-6 right-3 z-30 pointer-events-none">
                    <div className="px-2 py-0.5 rounded-lg bg-black/50 border border-white/10 text-white/80 font-mono text-[9px] shadow backdrop-blur-sm">
                      {watermarkText}
                    </div>
                  </div>
                )}

                {/* Animated Shorts Retention Progress Bar */}
                {progressBar && (
                  <div className="absolute bottom-0 inset-x-0 h-1.5 bg-black/50 z-30 overflow-hidden pointer-events-none">
                    <div
                      className="h-full transition-all duration-75"
                      style={{
                        width: `${Math.min(100, Math.max(0, ((currentVideoTime - startTime) / Math.max(0.1, endTime - startTime)) * 100))}%`,
                        backgroundColor: progressBarColor === "pink" ? "#EC4899" : progressBarColor === "yellow" ? "#EAB308" : progressBarColor === "cyan" ? "#06B6D4" : progressBarColor === "red" ? "#EF4444" : "#10B981"
                      }}
                    />
                  </div>
                )}

                {/* Real-time Video-Synchronized Auto-Captions Overlay */}
                <div
                  className="absolute inset-x-4 pointer-events-none transition-all duration-100 flex"
                  style={{
                    top: `${yOffsetPercent}%`,
                    transform: "translateY(-50%)",
                    justifyContent: horizontalAlign === "left" ? "flex-start" : horizontalAlign === "right" ? "flex-end" : "center"
                  }}
                >
                  {(() => {
                    // Find matching speech segment for current playback second (prioritize interactive editableSegments)
                    const activeSegmentsPool = (editableSegments && editableSegments.length > 0) ? editableSegments : (clip.segments || []);
                    const activeSeg = activeSegmentsPool.find(
                      (s: any) => currentVideoTime >= (s.start ?? s.start_time) && currentVideoTime <= (s.end ?? s.end_time)
                    ) || (
                      // Conversational pause persistence: keep subtitle on screen for up to 1.5s after spoken
                      activeSegmentsPool.find(
                        (s: any) => currentVideoTime >= (s.end ?? s.end_time) && (currentVideoTime - (s.end ?? s.end_time)) < 1.5
                      )
                    ) || (
                      // When paused at start, display first segment as styling preview
                      (!isPlaying && activeSegmentsPool.length > 0) ? activeSegmentsPool[0] : null
                    );

                    if (!activeSeg) {
                      if (activeSegmentsPool.length === 0) {
                        return (
                          <div className="inline-block px-3 py-1.5 rounded-xl bg-slate-950/80 border border-slate-700 text-[11px] text-slate-300 shadow">
                            <span>🎙️ Click &quot;Generate Auto-Captions&quot; above to transcribe</span>
                          </div>
                        );
                      }
                      return null;
                    }

                    const words = Array.isArray(activeSeg?.words) ? activeSeg.words : [];
                    let renderedContent = null;

                    if (animationStyle === "single_word" && words.length > 0) {
                      const activeWord = words.find((w: any) => currentVideoTime >= w.start && currentVideoTime <= w.end) || words[0];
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
                    } else if (animationStyle === "chunk_2_3" && words.length > 0) {
                      let activeIdx = words.findIndex((w: any) => currentVideoTime >= w.start && currentVideoTime <= w.end);
                      if (activeIdx < 0) activeIdx = 0;
                      const chunkStart = Math.floor(activeIdx / 3) * 3;
                      const chunkWords = words.slice(chunkStart, chunkStart + 3);
                      renderedContent = (
                        <div className="flex flex-wrap justify-center gap-1.5">
                          {chunkWords.map((w: any, idx: number) => {
                            const isWordActive = currentVideoTime >= w.start && currentVideoTime <= w.end;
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
                    } else if (animationStyle === "sentence" || words.length === 0) {
                      renderedContent = <span>{activeSeg.text}</span>;
                    } else {
                      renderedContent = (
                        <div className="flex flex-wrap justify-center gap-1">
                          {words.map((w: any, idx: number) => {
                            const isWordActive = currentVideoTime >= w.start && currentVideoTime <= w.end;
                            const isWordPast = currentVideoTime > w.end;
                            return (
                              <span
                                key={idx}
                                className={`transition-all duration-75 inline-block ${
                                  isWordActive ? "scale-110 font-black -translate-y-0.5" : ""
                                }`}
                                style={{
                                  color: isWordActive ? highlightColor : primaryColor,
                                  textDecoration: isWordActive && (animationStyle === "karaoke" || animationStyle === "bounce") ? "underline" : "none",
                                  opacity: isWordActive || isWordPast || !isPlaying ? 1.0 : 0.85,
                                  filter: isWordActive && (selectedPreset === "neon" || selectedPreset === "submagic") ? "drop-shadow(0 0 12px #00ffff) drop-shadow(0 0 4px #00ff66)" : "none"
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
                        style={{
                          backgroundColor: showBox ? "rgba(0,0,0,0.85)" : "transparent",
                        }}
                      >
                        <div
                          className="font-extrabold uppercase tracking-wide leading-tight flex justify-center text-center"
                          style={{
                            fontFamily: fontName,
                            fontSize: `${Math.max(16, Math.min(56, Math.round(fontSize * 0.75)))}px`,
                            color: primaryColor,
                            textAlign: horizontalAlign,
                            textShadow: `2px 2px 4px ${outlineColor}, -2px -2px 4px ${outlineColor}, 2px -2px 4px ${outlineColor}, -2px 2px 4px ${outlineColor}`
                          }}
                        >
                          {renderedContent}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Clip Range Playback Toolbar */}
              <div className="flex items-center justify-between gap-2 mt-4 w-full max-w-[360px] text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setCurrentVideoTime(startTime);
                    if (videoRef.current) {
                      videoRef.current.currentTime = startTime;
                    } else if (ytIframeRef.current?.contentWindow) {
                      ytIframeRef.current.contentWindow.postMessage(JSON.stringify({ event: "command", func: "seekTo", args: [startTime, true] }), "*");
                    }
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 transition font-mono"
                  title="Jump to Start of Selected Clip"
                >
                  ⏮️ {Number(startTime || 0).toFixed(1)}s
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (videoRef.current) {
                      if (videoRef.current.paused) {
                        if (videoRef.current.currentTime < startTime || videoRef.current.currentTime >= endTime) {
                          videoRef.current.currentTime = startTime;
                        }
                        videoRef.current.play();
                        setIsPlaying(true);
                      } else {
                        videoRef.current.pause();
                        setIsPlaying(false);
                      }
                    } else {
                      setIsPlaying((prev) => {
                        const next = !prev;
                        if (next && (currentVideoTime < startTime || currentVideoTime >= endTime)) {
                          setCurrentVideoTime(startTime);
                        }
                        if (ytIframeRef.current?.contentWindow) {
                          ytIframeRef.current.contentWindow.postMessage(
                            JSON.stringify({ event: "command", func: next ? "playVideo" : "pauseVideo", args: [] }),
                            "*"
                          );
                        }
                        return next;
                      });
                    }
                  }}
                  className="flex-1 py-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-pink-600 font-bold text-white shadow hover:from-indigo-500 hover:to-pink-500 transition flex items-center justify-center gap-1.5"
                >
                  {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span>{isPlaying ? "Pause Clip" : `Play Clip (${Number(startTime || 0).toFixed(1)}s - ${Number(endTime || 0).toFixed(1)}s)`}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const target = Math.max(startTime, endTime - 0.5);
                    setCurrentVideoTime(target);
                    if (videoRef.current) {
                      videoRef.current.currentTime = target;
                    } else if (ytIframeRef.current?.contentWindow) {
                      ytIframeRef.current.contentWindow.postMessage(JSON.stringify({ event: "command", func: "seekTo", args: [target, true] }), "*");
                    }
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 transition font-mono"
                  title="Jump to End of Selected Clip"
                >
                  ⏭️ {Number(endTime || 0).toFixed(1)}s
                </button>

                <button
                  type="button"
                  onClick={() => setIsLooping(!isLooping)}
                  className={`p-1.5 rounded-lg border transition ${
                    isLooping ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-400" : "bg-slate-800 border-slate-700 text-slate-400"
                  }`}
                  title={isLooping ? "Looping enabled: clip repeats automatically" : "Looping disabled"}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Timeline Scrubbing & Boundary Controls */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
              <div className="flex items-center justify-between text-xs font-semibold text-white">
                <span className="flex items-center gap-1.5"><Clock className="h-4 w-4 text-indigo-400" /> Clip Boundaries</span>
                <span className="text-pink-400 font-mono">{Math.round(endTime - startTime)}s Total Duration</span>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Start Time (seconds)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={startTime}
                    onChange={(e) => setStartTime(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">End Time (seconds)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="1"
                    value={endTime}
                    onChange={(e) => setEndTime(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveSettings}
                  className="flex-1 rounded-xl bg-indigo-600 hover:bg-indigo-500 py-2.5 text-xs font-semibold text-white shadow transition flex items-center justify-center gap-1.5"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Apply Boundary Changes</span>
                </button>
                <button
                  type="button"
                  onClick={handleResyncCaptions}
                  disabled={resyncingCaptions}
                  className="rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 px-3 py-2.5 text-xs font-semibold text-slate-200 transition flex items-center justify-center gap-1.5"
                  title="Resync Subtitles across extended boundaries"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${resyncingCaptions ? "animate-spin text-pink-400" : ""}`} />
                  <span>Resync Captions</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right: Customization Panels (6 cols - bounded scroll matching video height) */}
          <div className="lg:col-span-6 space-y-4 lg:h-[calc(100vh-8.5rem)] lg:overflow-y-auto lg:pr-2">
            {/* Tab Selector */}
            <div className="flex items-center rounded-xl border border-slate-800 bg-slate-900 p-1 text-xs overflow-x-auto scrollbar-none gap-1 sm:gap-0">
              <button
                onClick={() => setActiveTab("style")}
                className={`shrink-0 sm:shrink sm:flex-1 px-3 py-2 rounded-lg font-semibold transition flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  activeTab === "style" ? "bg-indigo-600 text-white shadow" : "text-slate-400 hover:text-white"
                }`}
              >
                <Sliders className="h-3.5 w-3.5" />
                <span>Style</span>
              </button>

              <button
                onClick={() => setActiveTab("video_edit")}
                className={`shrink-0 sm:shrink sm:flex-1 px-3 py-2 rounded-lg font-semibold transition flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  activeTab === "video_edit" ? "bg-indigo-600 text-white shadow" : "text-slate-400 hover:text-white"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 text-pink-400" />
                <span>Studio</span>
              </button>

              <button
                onClick={() => setActiveTab("captions")}
                className={`shrink-0 sm:shrink sm:flex-1 px-3 py-2 rounded-lg font-semibold transition flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  activeTab === "captions" ? "bg-indigo-600 text-white shadow" : "text-slate-400 hover:text-white"
                }`}
              >
                <Captions className="h-3.5 w-3.5" />
                <span>Captions ({editableSegments.length || clip?.segments?.length || 0})</span>
              </button>

              <button
                onClick={() => {
                  setActiveTab("assistant");
                  if (!aiContent) handleGenerateAiMetadata();
                }}
                className={`shrink-0 sm:shrink sm:flex-1 px-3 py-2 rounded-lg font-semibold transition flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  activeTab === "assistant" ? "bg-indigo-600 text-white shadow" : "text-slate-400 hover:text-white"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>AI Copy</span>
              </button>

              <button
                onClick={() => {
                  setActiveTab("thumbnail");
                  if (extractedFrames.length === 0) handleExtractFrames();
                }}
                className={`shrink-0 sm:shrink sm:flex-1 px-3 py-2 rounded-lg font-semibold transition flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  activeTab === "thumbnail" ? "bg-indigo-600 text-white shadow" : "text-slate-400 hover:text-white"
                }`}
              >
                <ImageIcon className="h-3.5 w-3.5" />
                <span>Thumbnail</span>
              </button>

              <button
                onClick={() => setActiveTab("virality")}
                className={`shrink-0 sm:shrink sm:flex-1 px-3 py-2 rounded-lg font-semibold transition flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  activeTab === "virality" ? "bg-gradient-to-r from-amber-600 to-pink-600 text-white shadow" : "text-slate-400 hover:text-white"
                }`}
              >
                <TrendingUp className="h-3.5 w-3.5 text-amber-300" />
                <span>Virality ({clip?.viral_score || 85})</span>
              </button>
            </div>

            {/* TAB 1: Style & Framing */}
            {activeTab === "style" && (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-6">
                {/* Aspect Ratio Switcher */}
                <div>
                  <label className="block text-xs font-bold text-white mb-2 flex items-center gap-1.5">
                    <Crop className="h-4 w-4 text-indigo-400" />
                    <span>Aspect Ratio</span>
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { id: "9:16", name: "9:16 (Shorts)" },
                      { id: "1:1", name: "1:1 (Square)" },
                      { id: "4:5", name: "4:5 (Feed)" },
                      { id: "16:9", name: "16:9 (Wide)" }
                    ].map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setAspectRatio(item.id)}
                        className={`py-2 px-2.5 rounded-xl text-xs font-semibold text-center border transition ${
                          aspectRatio === item.id
                            ? "bg-indigo-600 border-indigo-500 text-white shadow"
                            : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
                        }`}
                      >
                        {item.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Framing Strategy */}
                <div>
                  <label className="block text-xs font-bold text-white mb-2">
                    Vertical Framing Mode
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { id: "center", name: "Center Crop" },
                      { id: "face_track", name: "Face Tracking" },
                      { id: "blur_fill", name: "Blurred Fill" },
                      { id: "split_screen", name: "👥 2-Speaker Split" }
                    ].map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setFramingMode(item.id)}
                        className={`py-2 px-2 rounded-xl text-xs font-medium text-center border transition ${
                          framingMode === item.id
                            ? "bg-indigo-600 border-indigo-500 text-white font-semibold shadow"
                            : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
                        }`}
                      >
                        {item.name}
                      </button>
                    ))}
                  </div>

                  {framingMode === "face_track" && (
                    <div className="mt-2.5 p-2.5 rounded-xl border border-indigo-500/40 bg-indigo-950/40 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                        <span className="text-indigo-200 text-[11px]">
                          Speaker Face Tracked: <span className="font-mono font-bold text-white">{((clip?.face_center_x ?? 0.5) * 100).toFixed(0)}% X, {((clip?.face_center_y ?? 0.35) * 100).toFixed(0)}% Y</span>
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleReAnalyzeFace}
                        disabled={reAnalyzingFace}
                        className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-[10px] font-bold text-white transition disabled:opacity-50 flex items-center gap-1 shadow"
                      >
                        {reAnalyzingFace ? "Scanning..." : "🎯 Re-Scan Face"}
                      </button>
                    </div>
                  )}
                </div>

                {/* Subtitle Font & Animation Style */}
                <div className="pt-4 border-t border-slate-800 space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Captions className="h-4 w-4 text-pink-400" />
                      <span>Subtitle Customizer</span>
                    </h4>

                    {clip.segments && clip.segments.length > 0 && (
                      <button
                        type="button"
                        onClick={handleToggleScript}
                        disabled={switchingScript}
                        title="Toggle Hindi Devanagari script to Latin Hinglish phonetics"
                        className="px-2.5 py-1 rounded-lg bg-pink-600/20 border border-pink-500/40 text-[11px] font-bold text-pink-300 hover:bg-pink-600/30 transition disabled:opacity-50 flex items-center gap-1.5"
                      >
                        <span>🔤</span>
                        <span>{switchingScript ? "Switching..." : "Script Switcher (Devanagari ⇄ Hinglish)"}</span>
                      </button>
                    )}
                  </div>

                  {/* Caption Display Mode Layout (Single Word, Chunks, Karaoke, Sentence) */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-[11px] text-slate-400 font-semibold flex items-center gap-1.5">
                        <Type className="h-3.5 w-3.5 text-pink-400" />
                        <span>Caption Display Mode (Animation & Structure)</span>
                      </label>
                      <span className="text-[10px] text-pink-400 font-semibold uppercase">{animationStyle}</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[
                        { id: "karaoke", label: "🎤 Word Karaoke", desc: "Illuminates active spoken words" },
                        { id: "single_word", label: "🔥 1-Word Pop", desc: "1 punchy word at a time" },
                        { id: "chunk_2_3", label: "⚡ 2-3 Word Chunks", desc: "Fast-reading Hormozi blocks" },
                        { id: "sentence", label: "📜 Clean Sentence", desc: "Full line subtitle display" }
                      ].map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setAnimationStyle(m.id)}
                          className={`p-2 rounded-xl text-left border transition ${
                            animationStyle === m.id
                              ? "bg-pink-600/20 border-pink-500 text-white shadow-md shadow-pink-500/10"
                              : "bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700"
                          }`}
                        >
                          <p className="font-bold text-[11px]">{m.label}</p>
                          <p className="text-[9px] text-slate-400 mt-0.5">{m.desc}</p>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Signature Creator Subtitle Presets (10 Rich Styles) */}
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1.5 font-semibold">
                      ⚡ Signature Creator Subtitle Presets (Choose Style)
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                      {[
                        { id: "submagic", label: "🔮 Submagic Glow" },
                        { id: "hormozi", label: "🔥 Hormozi Pop" },
                        { id: "mrbeast", label: "⚡ MrBeast Kinetic" },
                        { id: "golden_luxury", label: "👑 Golden Luxury" },
                        { id: "desi_creator", label: "🇮🇳 Desi Social" },
                        { id: "neon", label: "🌈 Neon Glow" },
                        { id: "red_alert", label: "🚨 Red Alert" },
                        { id: "ali_abdaal", label: "☕ Ali Abdaal" },
                        { id: "glitch_rebel", label: "💥 Cyber Glitch" },
                        { id: "clean_reveal", label: "📄 Clean Reveal" },
                      ].map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => applyCreatorPreset(p.id)}
                          className={`px-2 py-2 rounded-xl text-[11px] font-bold border transition text-center flex items-center justify-center ${
                            selectedPreset === p.id
                              ? "bg-gradient-to-r from-pink-600 to-indigo-600 text-white border-pink-500 shadow-md shadow-pink-500/20"
                              : "bg-slate-950 border-slate-800 text-slate-300 hover:text-white hover:border-slate-700"
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* AI Enhancements: B-Roll, Animated Stickers, and SFX Sound Effects */}
                  <div className="rounded-xl border border-pink-500/30 bg-slate-950/70 p-4 space-y-4">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-pink-400" />
                      <span className="text-xs font-bold text-white uppercase tracking-wider">AI Viral Production Suite</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {/* Auto B-Roll Toggle */}
                      <div className="flex items-center justify-between p-2.5 rounded-lg border border-slate-800 bg-slate-900/60">
                        <div>
                          <p className="text-xs font-semibold text-slate-200">🎬 Auto B-Roll</p>
                          <p className="text-[10px] text-slate-400">Cutaway footage overlays</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setEnableBroll(!enableBroll)}
                          className={`w-10 h-5 flex items-center rounded-full p-1 transition ${
                            enableBroll ? "bg-indigo-600 justify-end" : "bg-slate-700 justify-start"
                          }`}
                        >
                          <div className="bg-white w-3.5 h-3.5 rounded-full shadow-md transform" />
                        </button>
                      </div>

                      {/* Animated Stickers Toggle */}
                      <div className="flex items-center justify-between p-2.5 rounded-lg border border-slate-800 bg-slate-900/60">
                        <div>
                          <p className="text-xs font-semibold text-slate-200">🎭 Sticker Popups</p>
                          <p className="text-[10px] text-slate-400">Bouncy emojis & icons</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setEnableStickers(!enableStickers)}
                          className={`w-10 h-5 flex items-center rounded-full p-1 transition ${
                            enableStickers ? "bg-pink-600 justify-end" : "bg-slate-700 justify-start"
                          }`}
                        >
                          <div className="bg-white w-3.5 h-3.5 rounded-full shadow-md transform" />
                        </button>
                      </div>

                      {/* Caption SFX Audio Toggle */}
                      <div className="flex items-center justify-between p-2.5 rounded-lg border border-slate-800 bg-slate-900/60">
                        <div>
                          <p className="text-xs font-semibold text-slate-200">🔊 SFX Sound Effects</p>
                          <p className="text-[10px] text-slate-400">Whoosh, pop & chimes</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setEnableSfx(!enableSfx)}
                          className={`w-10 h-5 flex items-center rounded-full p-1 transition ${
                            enableSfx ? "bg-emerald-600 justify-end" : "bg-slate-700 justify-start"
                          }`}
                        >
                          <div className="bg-white w-3.5 h-3.5 rounded-full shadow-md transform" />
                        </button>
                      </div>
                    </div>

                    {enableSfx && (
                      <div className="flex items-center gap-3 pt-1">
                        <span className="text-[10px] font-semibold text-slate-400 shrink-0">SFX Volume:</span>
                        <input
                          type="range"
                          min="0.1"
                          max="1.0"
                          step="0.05"
                          value={sfxVolume}
                          onChange={(e) => setSfxVolume(parseFloat(e.target.value))}
                          className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                        />
                        <span className="text-[10px] font-bold text-emerald-400 w-8 text-right">
                          {Math.round(sfxVolume * 100)}%
                        </span>
                      </div>
                    )}
                  </div>

                  {/* AI Smart Auto-Placement Button */}
                  <div className="p-3.5 rounded-xl border border-indigo-500/30 bg-gradient-to-r from-indigo-950/40 via-purple-950/30 to-pink-950/20 space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Sparkles className="h-4 w-4 text-indigo-400 shrink-0" />
                        <div>
                          <p className="text-xs font-bold text-white">🧠 AI Smart Placement & Auto-Adjust</p>
                          <p className="text-[10px] text-slate-400">
                            AI analyzes speaker faces and scene action to position titles and subtitles where they look best
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleAiAutoPlacement}
                        disabled={analyzingAiPosition}
                        className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-pink-600 hover:from-indigo-500 hover:to-pink-500 text-[11px] font-bold text-white shadow transition disabled:opacity-50 flex items-center gap-1.5 shrink-0"
                      >
                        {analyzingAiPosition ? (
                          <>
                            <div className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
                            <span>Analyzing...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="h-3 w-3" />
                            <span>Auto-Adjust with AI</span>
                          </>
                        )}
                      </button>
                    </div>
                    {aiPlacementReason && (
                      <p className="text-[11px] text-indigo-200 font-medium bg-slate-950/70 p-2.5 rounded-lg border border-indigo-500/20 flex items-center gap-2">
                        <span>✨</span>
                        <span>{aiPlacementReason}</span>
                      </p>
                    )}
                  </div>

                  {/* Auto-Emoji Engine Switch */}
                  <div className="flex items-center justify-between p-3 rounded-xl border border-pink-500/30 bg-pink-500/10">
                    <div className="flex items-center gap-2">
                      <Smile className="h-4 w-4 text-pink-400 shrink-0" />
                      <div>
                        <p className="text-xs font-bold text-white">✨ Auto-Inject Contextual Emojis</p>
                        <p className="text-[10px] text-slate-400">
                          ScaleReach & Clucap AI engine injects viral emojis on keywords (money, fire, shock, rocket)
                        </p>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={autoEmojis}
                      onChange={(e) => setAutoEmojis(e.target.checked)}
                      className="h-4 w-4 accent-pink-500 rounded cursor-pointer"
                    />
                  </div>

                  {/* Typography & Font Settings */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] text-slate-400 font-semibold">Font Family</label>
                        <button
                          type="button"
                          onClick={() => fontInputRef.current?.click()}
                          disabled={uploadingFont}
                          className="text-[10px] text-pink-400 hover:underline flex items-center gap-1"
                        >
                          <Upload className="h-2.5 w-2.5" />
                          <span>{uploadingFont ? "Uploading..." : "Upload .TTF/.OTF"}</span>
                        </button>
                        <input
                          ref={fontInputRef}
                          type="file"
                          accept=".ttf,.otf"
                          onChange={handleFontUpload}
                          className="hidden"
                        />
                      </div>
                      <select
                        value={fontName}
                        onChange={(e) => setFontName(e.target.value)}
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-xs text-white outline-none focus:border-indigo-500"
                      >
                        <option value="Impact">Impact (Viral Hook Classic)</option>
                        <option value="Montserrat">Montserrat (Modern Bold Sans)</option>
                        <option value="Bebas Neue">Bebas Neue (Tall Short-Form)</option>
                        <option value="Arial Black">Arial Black (Heavy Punchy)</option>
                        <option value="Poppins">Poppins (Clean Rounded)</option>
                        <option value="Baloo 2">Baloo 2 (Hindi/Devanagari Friendly)</option>
                        <option value="Noto Sans Devanagari">Noto Sans Devanagari</option>
                        <option value="Playfair Display">Playfair Display (Luxury Serif)</option>
                        <option value="Cinzel">Cinzel (Cinematic Roman Serif)</option>
                        <option value="Anton">Anton (Heavy Poster Display)</option>
                        <option value="Roboto">Roboto (Crisp Digital)</option>
                        <option value="Inter">Inter (Clean Tech)</option>
                        {customFonts.map((cf, idx) => (
                          <option key={idx} value={cf}>{cf} (Custom Uploaded)</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] text-slate-400 font-semibold">Font Size</label>
                        <span className="text-[11px] font-mono text-indigo-400">{fontSize}px</span>
                      </div>
                      <input
                        type="range"
                        min="24"
                        max="72"
                        value={fontSize}
                        onChange={(e) => setFontSize(Number(e.target.value))}
                        className="w-full accent-indigo-500 mt-2 cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Manual Placement: Quick Buttons & Vertical Slider */}
                  <div className="space-y-3 pt-3 border-t border-slate-800">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-white flex items-center gap-1.5">
                        <span>🎯 Manual Caption Placement (Adjust Anywhere)</span>
                      </label>
                      <span className="text-[11px] font-mono text-pink-400">{yOffsetPercent}% from Top</span>
                    </div>

                    {/* Quick Positions */}
                    <div className="grid grid-cols-5 gap-1.5">
                      {[
                        { label: "Top (18%)", pos: "top", y: 18 },
                        { label: "Upper (32%)", pos: "upper_third", y: 32 },
                        { label: "Center (50%)", pos: "middle", y: 50 },
                        { label: "Lower (74%)", pos: "lower_third", y: 74 },
                        { label: "Bottom (85%)", pos: "bottom", y: 85 },
                      ].map((item) => (
                        <button
                          key={item.label}
                          type="button"
                          onClick={() => {
                            setSubPosition(item.pos);
                            setYOffsetPercent(item.y);
                          }}
                          className={`py-1.5 px-1 rounded-lg text-[10px] font-bold border transition text-center ${
                            Math.abs(yOffsetPercent - item.y) <= 4
                              ? "bg-indigo-600 border-indigo-500 text-white shadow"
                              : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>

                    {/* Vertical Slider */}
                    <div>
                      <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                        <span>Vertical Position Slider (Top ⇄ Bottom)</span>
                        <span className="font-mono text-white">{yOffsetPercent}%</span>
                      </div>
                      <input
                        type="range"
                        min="10"
                        max="90"
                        step="1"
                        value={yOffsetPercent}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setYOffsetPercent(val);
                          if (val < 25) setSubPosition("top");
                          else if (val < 40) setSubPosition("upper_third");
                          else if (val < 60) setSubPosition("middle");
                          else if (val < 80) setSubPosition("lower_third");
                          else setSubPosition("bottom");
                        }}
                        className="w-full accent-pink-500 cursor-pointer"
                      />
                    </div>

                    {/* Horizontal Alignment & Box Toggle */}
                    <div className="grid grid-cols-2 gap-3 pt-2">
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1 font-semibold">Horizontal Align</label>
                        <div className="grid grid-cols-3 gap-1">
                          {(["left", "center", "right"] as const).map((align) => (
                            <button
                              key={align}
                              type="button"
                              onClick={() => setHorizontalAlign(align)}
                              className={`py-1.5 rounded-lg text-xs font-semibold capitalize border transition ${
                                horizontalAlign === align
                                  ? "bg-indigo-600 border-indigo-500 text-white shadow"
                                  : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
                              }`}
                            >
                              {align}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between p-2 rounded-xl border border-slate-800 bg-slate-950 self-end">
                        <label className="text-xs text-slate-300 font-semibold cursor-pointer">
                          Solid Background Box
                        </label>
                        <input
                          type="checkbox"
                          checked={showBox}
                          onChange={(e) => setShowBox(e.target.checked)}
                          className="h-4 w-4 accent-indigo-500 rounded cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Colors & Animation */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-800">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1 font-semibold">Text Color</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={primaryColor}
                          onChange={(e) => setPrimaryColor(e.target.value)}
                          className="w-8 h-8 rounded-lg bg-transparent border border-slate-700 cursor-pointer"
                        />
                        <span className="text-[11px] font-mono text-slate-300">{primaryColor}</span>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1 font-semibold">Active Highlight</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={highlightColor}
                          onChange={(e) => setHighlightColor(e.target.value)}
                          className="w-8 h-8 rounded-lg bg-transparent border border-slate-700 cursor-pointer"
                        />
                        <span className="text-[11px] font-mono text-slate-300">{highlightColor}</span>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1 font-semibold">Outline / Shadow</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={outlineColor}
                          onChange={(e) => setOutlineColor(e.target.value)}
                          className="w-8 h-8 rounded-lg bg-transparent border border-slate-700 cursor-pointer"
                        />
                        <span className="text-[11px] font-mono text-slate-300">{outlineColor}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Audio Controls */}
                <div className="pt-4 border-t border-slate-800 space-y-3">
                  <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Volume2 className="h-4 w-4 text-emerald-400" />
                    <span>Audio Enhancement</span>
                  </h4>

                  <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={normalizeAudio}
                      onChange={(e) => setNormalizeAudio(e.target.checked)}
                      className="accent-indigo-500 rounded"
                    />
                    <span>EBU R128 Broadcast Loudness Normalization</span>
                  </label>

                  <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={trimSilence}
                      onChange={(e) => setTrimSilence(e.target.checked)}
                      className="accent-indigo-500 rounded"
                    />
                    <span>Trim Unnatural Dead Silences</span>
                  </label>
                </div>
              </div>
            )}

            {/* TAB: Video Studio (CapCut Alternative Editing Suite) */}
            {activeTab === "video_edit" && (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-6">
                <div>
                  <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 text-pink-400" />
                    <span>🎬 Video Studio (CapCut Alternative Suite)</span>
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Professional in-app video editing: color grading, pacing multiplier, animated progress bar, hook banner, and creator watermark.
                  </p>
                </div>

                {/* 1. Color Grading Filters */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-white flex items-center gap-1.5">
                    <span>🎨 Video Color Grading Preset</span>
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {[
                      { id: "none", name: "🌟 Natural", desc: "Original Raw Camera" },
                      { id: "cinematic", name: "🌅 Cinematic Warm", desc: "Warm film curves & rich contrast" },
                      { id: "vibrant", name: "⚡ Viral Vibrant", desc: "High saturation pop for Shorts/Reels" },
                      { id: "moody", name: "❄️ Moody Cool", desc: "Modern blue shadows & crisp drama" },
                      { id: "vintage", name: "🎞️ Vintage 90s", desc: "Retro film aesthetic & soft grain" },
                      { id: "cyberpunk", name: "🔮 Cyberpunk Neon", desc: "High dynamic neon pop" }
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setVideoFilter(f.id)}
                        className={`p-2.5 rounded-xl border text-left transition ${
                          videoFilter === f.id
                            ? "bg-indigo-600/30 border-indigo-500 ring-1 ring-indigo-500 text-white"
                            : "bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white"
                        }`}
                      >
                        <div className="text-xs font-bold">{f.name}</div>
                        <div className="text-[10px] text-slate-400">{f.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* 2. Video Pacing Multiplier */}
                <div className="space-y-2 pt-4 border-t border-slate-800">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-white flex items-center gap-1.5">
                      <span>⚡ Pacing & Speed Multiplier (Viral Shorts Retention)</span>
                    </label>
                    <span className="text-xs font-mono text-pink-400 font-bold">{playbackSpeed}x Speed</span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Accelerates clip pacing to keep viewer retention high without distorting voice pitch.
                  </p>
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { speed: 1.0, label: "1.0x (Normal)" },
                      { speed: 1.1, label: "1.1x (Viral Hook 🔥)" },
                      { speed: 1.15, label: "1.15x (Brisk)" },
                      { speed: 1.25, label: "1.25x (Fast)" }
                    ].map((item) => (
                      <button
                        key={item.speed}
                        type="button"
                        onClick={() => setPlaybackSpeed(item.speed)}
                        className={`py-2 px-2 rounded-xl text-xs font-bold border transition text-center ${
                          playbackSpeed === item.speed
                            ? "bg-indigo-600 border-indigo-500 text-white shadow"
                            : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 3. Animated Shorts Retention Progress Bar */}
                <div className="space-y-3 pt-4 border-t border-slate-800">
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="text-xs font-bold text-white flex items-center gap-1.5">
                        <span>📊 Animated Retention Progress Bar</span>
                      </label>
                      <p className="text-[11px] text-slate-400">
                        Smooth progress bar at the bottom to motivate viewers to watch to the finish.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setProgressBar(!progressBar)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition border ${
                        progressBar
                          ? "bg-emerald-600/30 border-emerald-500 text-emerald-300"
                          : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
                      }`}
                    >
                      {progressBar ? "✓ Enabled" : "Off"}
                    </button>
                  </div>

                  {progressBar && (
                    <div className="flex items-center gap-2 pt-1 flex-wrap">
                      <span className="text-[11px] text-slate-400 font-medium">Bar Color:</span>
                      {[
                        { id: "pink", bg: "bg-pink-500", label: "🌸 Pink" },
                        { id: "yellow", bg: "bg-yellow-400", label: "⚡ Yellow" },
                        { id: "cyan", bg: "bg-cyan-400", label: "💎 Cyan" },
                        { id: "red", bg: "bg-red-500", label: "🔴 Red" },
                        { id: "emerald", bg: "bg-emerald-400", label: "🌿 Green" }
                      ].map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setProgressBarColor(c.id)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border flex items-center gap-1 transition ${
                            progressBarColor === c.id
                              ? "border-white text-white bg-slate-800 shadow"
                              : "border-slate-800 text-slate-400 bg-slate-950"
                          }`}
                        >
                          <span className={`h-2 w-2 rounded-full ${c.bg}`} />
                          <span>{c.label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* 4. Top Hook Headline Banner */}
                <div className="space-y-2 pt-4 border-t border-slate-800">
                  <label className="block text-xs font-bold text-white flex items-center gap-1.5">
                    <span>🏷️ Top Hook Headline Banner</span>
                  </label>
                  <p className="text-[11px] text-slate-400">
                    High-contrast text banner pinned to the top of the video to hook viewers instantly.
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={topHookBanner}
                      onChange={(e) => setTopHookBanner(e.target.value)}
                      placeholder="e.g. WAIT TILL THE END 😱 or MUST-KNOW TIP"
                      className="flex-1 rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                    />
                    {topHookBanner && (
                      <button
                        type="button"
                        onClick={() => setTopHookBanner("")}
                        className="px-3 py-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white text-xs"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                {/* 5. Brand Logo / Creator Watermark */}
                <div className="space-y-2 pt-4 border-t border-slate-800">
                  <label className="block text-xs font-bold text-white flex items-center gap-1.5">
                    <span>💧 Creator Watermark / Handle</span>
                  </label>
                  <p className="text-[11px] text-slate-400">
                    Overlay your social handle to brand your clips and prevent content repost theft.
                  </p>
                  <input
                    type="text"
                    value={watermarkText}
                    onChange={(e) => setWatermarkText(e.target.value)}
                    placeholder="e.g. @your_channel or ClipForge"
                    className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                {/* 6. CapCut Kinetic Camera Animations */}
                <div className="space-y-2 pt-4 border-t border-slate-800">
                  <label className="block text-xs font-bold text-white flex items-center gap-1.5">
                    <span>🎬 CapCut Kinetic Camera Animation</span>
                  </label>
                  <p className="text-[11px] text-slate-400">
                    Kinetic camera motion to boost retention and emphasize viral moments.
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: "none", label: "🌟 None", desc: "Static clean framing" },
                      { id: "zoom_in", label: "🎥 Slow Zoom In", desc: "1.0x to 1.15x tension zoom" },
                      { id: "punch_in", label: "💥 Punch-In Pop", desc: "1.15x hook pop on speech" }
                    ].map((anim) => (
                      <button
                        key={anim.id}
                        type="button"
                        onClick={() => setCameraAnimation(anim.id)}
                        className={`p-2.5 rounded-xl border text-left transition ${
                          cameraAnimation === anim.id
                            ? "bg-indigo-600/30 border-indigo-500 ring-1 ring-indigo-500 text-white"
                            : "bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-white"
                        }`}
                      >
                        <div className="text-xs font-bold">{anim.label}</div>
                        <div className="text-[10px] text-slate-500">{anim.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* 7. CapCut Opening Transitions */}
                <div className="space-y-2 pt-4 border-t border-slate-800">
                  <label className="block text-xs font-bold text-white flex items-center gap-1.5">
                    <span>✨ Opening Hook Transition</span>
                  </label>
                  <p className="text-[11px] text-slate-400">
                    High-impact transition at clip start to stop viewer scrolling.
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: "none", label: "⚡ Instant Cut", desc: "Crisp instant start" },
                      { id: "white_flash", label: "💥 White Flash", desc: "0.3s energetic viral flash" },
                      { id: "fade_black", label: "🌑 Fade from Black", desc: "0.4s cinematic dissolve" }
                    ].map((tr) => (
                      <button
                        key={tr.id}
                        type="button"
                        onClick={() => setTransitionStyle(tr.id)}
                        className={`p-2.5 rounded-xl border text-left transition ${
                          transitionStyle === tr.id
                            ? "bg-indigo-600/30 border-indigo-500 ring-1 ring-indigo-500 text-white"
                            : "bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-white"
                        }`}
                      >
                        <div className="text-xs font-bold">{tr.label}</div>
                        <div className="text-[10px] text-slate-500">{tr.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* 8. Manual Face Tracking Timeline & Focal Keyframes */}
                <div className="space-y-3 pt-4 border-t border-slate-800">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <label className="text-xs font-bold text-white flex items-center gap-1.5">
                        <span>🎯 Manual Speaker Focus & Pan Keyframes ({faceKeyframes.length})</span>
                      </label>
                      <p className="text-[11px] text-slate-400">
                        Manually choose which speaker/face to focus on at any second. Click directly on video or use presets below.
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setFramingMode("face_track");
                          const rel = Math.max(0, currentVideoTime - startTime);
                          const focalX = getActiveFocalX();
                          const label = focalX < 0.35 ? "Speaker Left" : focalX > 0.65 ? "Speaker Right" : "Center";
                          setFaceKeyframes((prev) => {
                            const filtered = prev.filter((k) => Math.abs(k.time - rel) > 0.5);
                            return [...filtered, { time: Number(rel.toFixed(1)), center_x: focalX, label }].sort((a, b) => a.time - b.time);
                          });
                        }}
                        className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white shadow transition flex items-center gap-1"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Add Focus at {currentVideoTime.toFixed(1)}s</span>
                      </button>

                      {faceKeyframes.length > 0 && (
                        <button
                          type="button"
                          onClick={handleSaveKeyframes}
                          disabled={isSavingKeyframes}
                          className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-xs font-bold text-white shadow transition disabled:opacity-50"
                        >
                          {isSavingKeyframes ? "Saving..." : "💾 Save Keyframes"}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Focal Position Quick Presets */}
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: "👤 Host / Left (25%)", x: 0.25, name: "Speaker Left" },
                      { label: "👥 Center (50%)", x: 0.50, name: "Center" },
                      { label: "👤 Guest / Right (75%)", x: 0.75, name: "Speaker Right" }
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setFramingMode("face_track");
                          const rel = Math.max(0, currentVideoTime - startTime);
                          setFaceKeyframes((prev) => {
                            const filtered = prev.filter((k) => Math.abs(k.time - rel) > 0.5);
                            return [...filtered, { time: Number(rel.toFixed(1)), center_x: preset.x, label: preset.name }].sort((a, b) => a.time - b.time);
                          });
                        }}
                        className="p-2 rounded-xl bg-slate-950 border border-slate-800 hover:border-indigo-500 text-slate-300 hover:text-white text-xs font-semibold text-center transition"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  {/* Keyframes Visual Timeline Track */}
                  {faceKeyframes.length > 0 ? (
                    <div className="space-y-2 p-3 rounded-xl bg-slate-950 border border-slate-800">
                      <div className="text-[11px] font-medium text-slate-400 flex items-center justify-between">
                        <span>Active Keyframe Sequence:</span>
                        <span className="text-purple-400 font-mono">Current Focal X: {(getActiveFocalX() * 100).toFixed(0)}%</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {faceKeyframes.map((kf, idx) => (
                          <div
                            key={idx}
                            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 border border-purple-500/40 text-xs text-purple-200"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                const targetSec = startTime + kf.time;
                                if (videoRef.current) {
                                  videoRef.current.currentTime = targetSec;
                                  setCurrentVideoTime(targetSec);
                                  syncMirrors(targetSec, false);
                                }
                              }}
                              className="font-bold hover:underline"
                            >
                              ⏱️ {kf.time.toFixed(1)}s: {kf.label || `${(kf.center_x * 100).toFixed(0)}% X`}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setFaceKeyframes((prev) => prev.filter((_, i) => i !== idx));
                              }}
                              className="text-slate-500 hover:text-rose-400 font-bold ml-1"
                              title="Delete keyframe"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 text-[11px] text-slate-500 text-center">
                      No manual keyframes yet. Click &quot;Add Focus&quot; or click directly on the video to pin speaker camera tracking!
                    </div>
                  )}
                </div>

                {/* 9. In-Editor Cut & Split Tool */}
                <div className="space-y-3 pt-4 border-t border-slate-800">
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="text-xs font-bold text-white flex items-center gap-1.5">
                        <span>✂️ CapCut Cut & Split Sub-segments</span>
                      </label>
                      <p className="text-[11px] text-slate-400">
                        Mark cut points at current video playhead to slice awkward pauses.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const rel = Number((currentVideoTime - startTime).toFixed(1));
                        if (!splitCutTimes.includes(rel) && rel > 0 && rel < (endTime - startTime)) {
                          setSplitCutTimes((prev) => [...prev, rel].sort((a, b) => a - b));
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-pink-600/30 border border-pink-500 text-pink-300 hover:bg-pink-600/50 text-xs font-bold transition flex items-center gap-1"
                    >
                      <span>✂️ Split at {currentVideoTime.toFixed(1)}s</span>
                    </button>
                  </div>

                  {splitCutTimes.length > 0 && (
                    <div className="flex flex-wrap gap-2 p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs">
                      {splitCutTimes.map((cut, idx) => (
                        <span key={idx} className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 flex items-center gap-1.5">
                          <span>Split #{idx + 1}: {cut}s</span>
                          <button
                            type="button"
                            onClick={() => setSplitCutTimes((prev) => prev.filter((_, i) => i !== idx))}
                            className="text-slate-500 hover:text-rose-400 font-bold"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* 10. Audio Mastering & Boosting */}
                <div className="space-y-3 pt-4 border-t border-slate-800">
                  <label className="block text-xs font-bold text-white flex items-center gap-1.5">
                    <span>🔊 Audio Mastering & Boost (Verified Sound)</span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-medium text-slate-300">Volume Booster</span>
                        <span className="font-mono text-pink-400 font-bold">{Math.round(volume * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min="0.5"
                        max="2.0"
                        step="0.05"
                        value={volume}
                        onChange={(e) => setVolume(Number(e.target.value))}
                        className="w-full accent-pink-500"
                      />
                    </div>

                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                      <div>
                        <div className="text-xs font-medium text-slate-300">EBU R128 Normalization</div>
                        <div className="text-[10px] text-slate-500">Industry loudness leveling</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={normalizeAudio}
                        onChange={(e) => setNormalizeAudio(e.target.checked)}
                        className="h-4 w-4 rounded accent-indigo-600"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleSaveSettings}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-pink-600 font-bold text-xs text-white shadow-lg hover:from-indigo-500 hover:to-pink-500 transition"
                >
                  💾 Save Video Studio Settings
                </button>
              </div>
            )}

            {/* TAB: Interactive Subtitle Editor */}
            {activeTab === "captions" && (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Captions className="h-4 w-4 text-pink-400" />
                      <span>Interactive Subtitle Editor ({editableSegments.length} Segments)</span>
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      Click any word or sentence to correct typos, adjust start/end times, and sync immediately.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSaveEditedSegments}
                      disabled={isSavingSegments || editableSegments.length === 0}
                      className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white shadow transition disabled:opacity-50 flex items-center gap-1.5"
                    >
                      {isSavingSegments ? (
                        <>
                          <div className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
                          <span>Saving...</span>
                        </>
                      ) : (
                        <>
                          <span>💾 Save Subtitles</span>
                        </>
                      )}
                    </button>

                    {clip.segments && clip.segments.length > 0 && (
                      <button
                        type="button"
                        onClick={handleToggleScript}
                        disabled={switchingScript}
                        title="Toggle Hindi Devanagari script to Latin Hinglish phonetics"
                        className="px-2.5 py-1.5 rounded-lg bg-pink-600/20 border border-pink-500/40 text-[11px] font-bold text-pink-300 hover:bg-pink-600/30 transition disabled:opacity-50 flex items-center gap-1.5"
                      >
                        <span>🔤</span>
                        <span>{switchingScript ? "Switching..." : "Script Switcher"}</span>
                      </button>
                    )}
                  </div>
                </div>

                {editableSegments.length === 0 ? (
                  <div className="text-center py-12 space-y-3">
                    <AlertCircle className="h-8 w-8 text-amber-400 mx-auto" />
                    <p className="text-sm font-bold text-white">No Captions Available</p>
                    <p className="text-xs text-slate-400 max-w-sm mx-auto">
                      Auto-captions have not been transcribed for this video yet. Click below to transcribe speech locally with faster-whisper.
                    </p>
                    <button
                      type="button"
                      onClick={handleGenerateCaptions}
                      disabled={generatingCaptions}
                      className="px-4 py-2 rounded-xl bg-indigo-600 text-xs font-bold text-white shadow hover:bg-indigo-500 transition disabled:opacity-50 inline-flex items-center gap-1.5"
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>{generatingCaptions ? (captionGenProgress || "Transcribing...") : "⚡ Generate Auto-Captions with Whisper"}</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
                    {editableSegments.map((seg: any, idx: number) => {
                      const sStart = Number(seg.start ?? seg.start_time ?? 0);
                      const sEnd = Number(seg.end ?? seg.end_time ?? 0);
                      const isCurrent = currentVideoTime >= sStart && currentVideoTime <= sEnd;
                      return (
                        <div
                          key={seg.id || idx}
                          className={`p-3.5 rounded-xl border text-xs transition ${
                            isCurrent
                              ? "bg-indigo-950/70 border-indigo-500 text-white shadow-lg ring-1 ring-indigo-500/50"
                              : "bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700"
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mb-2">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  if (videoRef.current) {
                                    videoRef.current.currentTime = sStart;
                                    setCurrentVideoTime(sStart);
                                    videoRef.current.play();
                                    setIsPlaying(true);
                                  }
                                }}
                                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-indigo-600 text-white text-[10px] font-bold transition flex items-center gap-1"
                                title="Play this segment"
                              >
                                <span>▶️ Play</span>
                              </button>
                              <span className={isCurrent ? "text-pink-400 font-bold" : "text-slate-400"}>
                                {sStart.toFixed(1)}s - {sEnd.toFixed(1)}s
                              </span>
                            </div>

                            <div className="flex items-center gap-2">
                              {isCurrent && (
                                <span className="px-1.5 py-0.5 rounded bg-pink-500/20 text-pink-300 text-[9px] font-bold uppercase">
                                  Now Speaking
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setEditableSegments(prev => prev.filter((_, i) => i !== idx));
                                }}
                                className="text-slate-500 hover:text-red-400 text-xs px-1"
                                title="Delete this subtitle line"
                              >
                                🗑️
                              </button>
                            </div>
                          </div>

                          {/* Editable subtitle text */}
                          <textarea
                            rows={2}
                            value={seg.text || ""}
                            onChange={(e) => {
                              const newText = e.target.value;
                              setEditableSegments(prev => prev.map((s, i) => i === idx ? { ...s, text: newText } : s));
                            }}
                            className="w-full rounded-lg bg-slate-900 border border-slate-800 p-2.5 text-xs text-white focus:border-indigo-500 focus:outline-none leading-relaxed resize-none"
                            placeholder="Subtitle text..."
                          />
                        </div>
                      );
                    })}

                    <div className="flex items-center justify-between pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          const lastSeg = editableSegments[editableSegments.length - 1];
                          const newStart = lastSeg ? Number(lastSeg.end ?? lastSeg.end_time) + 0.1 : startTime;
                          const newEnd = newStart + 2.5;
                          setEditableSegments(prev => [
                            ...prev,
                            {
                              id: `new-${Date.now()}`,
                              start: Number(newStart.toFixed(1)),
                              end: Number(newEnd.toFixed(1)),
                              text: "New subtitle line"
                            }
                          ]);
                        }}
                        className="px-3 py-1.5 rounded-xl border border-dashed border-slate-700 hover:border-slate-500 text-xs text-slate-400 hover:text-white transition flex items-center gap-1.5"
                      >
                        <span>+ Add Subtitle Line</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleSaveEditedSegments}
                        disabled={isSavingSegments || editableSegments.length === 0}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white shadow-lg transition disabled:opacity-50 flex items-center gap-1.5"
                      >
                        <span>💾 Save All Subtitle Changes</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: AI Content Assistant */}
            {activeTab === "assistant" && (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-6">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 text-pink-400" />
                    <span>Viral Hooks & SEO Metadata</span>
                  </h4>
                  <button
                    onClick={handleGenerateAiMetadata}
                    disabled={generatingAi}
                    className="text-xs text-indigo-400 hover:underline flex items-center gap-1"
                  >
                    <RefreshCw className={`h-3 w-3 ${generatingAi ? "animate-spin" : ""}`} />
                    <span>Regenerate</span>
                  </button>
                </div>

                {generatingAi ? (
                  <div className="py-12 text-center text-xs text-slate-400">
                    <div className="h-6 w-6 animate-spin rounded-full border-2 border-pink-500 border-t-transparent mx-auto mb-2" />
                    Generating catchy titles & hooks...
                  </div>
                ) : aiContent ? (
                  <div className="space-y-4 text-xs">
                    {/* Titles */}
                    <div>
                      <label className="block text-slate-400 font-semibold mb-1.5">Viral Title Options</label>
                      <div className="space-y-1.5">
                        {aiContent.titles?.map((t: string, i: number) => (
                          <div
                            key={i}
                            onClick={() => copyToClipboard(t, `title_${i}`)}
                            className="p-2.5 rounded-lg border border-slate-800 bg-slate-950 flex items-center justify-between cursor-pointer hover:border-indigo-500/40"
                          >
                            <span className="text-white font-medium">{t}</span>
                            {copiedKey === `title_${i}` ? (
                              <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                            ) : (
                              <Copy className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Opening Hooks */}
                    <div>
                      <label className="block text-slate-400 font-semibold mb-1.5">Alternative Hooks</label>
                      <div className="space-y-1.5">
                        {aiContent.hooks?.map((h: string, i: number) => (
                          <div
                            key={i}
                            onClick={() => copyToClipboard(h, `hook_${i}`)}
                            className="p-2.5 rounded-lg border border-slate-800 bg-slate-950 flex items-center justify-between cursor-pointer hover:border-pink-500/40"
                          >
                            <span className="text-slate-200">&ldquo;{h}&rdquo;</span>
                            {copiedKey === `hook_${i}` ? (
                              <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                            ) : (
                              <Copy className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Hashtags */}
                    <div>
                      <div className="flex justify-between items-center mb-1.5">
                        <label className="text-slate-400 font-semibold">Hashtags</label>
                        <button
                          onClick={() => copyToClipboard(aiContent.hashtags?.join(" "), "hashtags")}
                          className="text-[11px] text-indigo-400 hover:underline"
                        >
                          {copiedKey === "hashtags" ? "Copied!" : "Copy All"}
                        </button>
                      </div>
                      <div className="p-2.5 rounded-lg border border-slate-800 bg-slate-950 flex flex-wrap gap-1.5 font-mono text-[11px] text-pink-400">
                        {aiContent.hashtags?.map((tag: string, i: number) => (
                          <span key={i}>{tag}</span>
                        ))}
                      </div>
                    </div>

                    {/* Educational MCQ (India-First) */}
                    {aiContent.educational_mcq && (
                      <div className="pt-2 border-t border-slate-800 space-y-2">
                        <label className="text-slate-300 font-bold flex items-center gap-1.5">
                          <FileQuestion className="h-3.5 w-3.5 text-amber-400" />
                          <span>Educational Quiz MCQ</span>
                        </label>
                        <div className="p-3 rounded-lg border border-slate-800 bg-slate-950 space-y-2">
                          <p className="font-semibold text-white">{aiContent.educational_mcq.question}</p>
                          <div className="space-y-1">
                            {aiContent.educational_mcq.options?.map((opt: string, i: number) => (
                              <div
                                key={i}
                                className={`p-2 rounded text-[11px] border ${
                                  i === aiContent.educational_mcq.correct_index
                                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300 font-semibold"
                                    : "border-slate-800 text-slate-400"
                                }`}
                              >
                                {opt}
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ) : null}
              </div>
            )}

            {/* TAB 3: Thumbnail Generator */}
            {activeTab === "thumbnail" && (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-4">
                <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                  <ImageIcon className="h-4 w-4 text-amber-400" />
                  <span>Custom Thumbnail Creator</span>
                </h4>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1.5">Overlay Banner Headline</label>
                  <input
                    type="text"
                    value={thumbOverlayText}
                    onChange={(e) => setThumbOverlayText(e.target.value)}
                    placeholder="VIRAL LESSON IN 60s"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-xs text-white outline-none"
                  />
                </div>

                {/* Candidate Frames */}
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1.5">Select Video Frame</label>
                  <div className="grid grid-cols-4 gap-2">
                    {extractedFrames.map((f, i) => (
                      <div
                        key={i}
                        onClick={() => setSelectedFrameTs(f.timestamp)}
                        className={`cursor-pointer rounded-lg overflow-hidden border-2 transition aspect-video bg-black ${
                          selectedFrameTs === f.timestamp ? "border-amber-400 shadow-md" : "border-slate-800"
                        }`}
                      >
                        <img
                          src={`${f.frame_url}`}
                          alt="Frame"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  onClick={handleGenerateThumbnail}
                  className="w-full rounded-xl bg-gradient-to-r from-amber-500 to-pink-500 py-2.5 text-xs font-bold text-white shadow hover:opacity-90 transition"
                >
                  Generate Thumbnail
                </button>

                {generatedThumbUrl && (
                  <div className="pt-2 text-center space-y-2">
                    <img
                      src={generatedThumbUrl}
                      alt="Generated Thumbnail"
                      className="mx-auto rounded-xl border border-slate-800 max-h-48 object-cover"
                    />
                    <a
                      href={generatedThumbUrl}
                      download="ClipForge_Thumbnail.jpg"
                      className="inline-flex items-center gap-1.5 text-xs text-amber-400 font-semibold hover:underline"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download Image (JPEG)</span>
                    </a>
                  </div>
                )}
              </div>
            )}

            {/* TAB 6: Opus Clip Virality & Retention Analysis */}
            {activeTab === "virality" && (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-6">
                {/* Hero Virality Card */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-6 p-6 rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950/40 border border-slate-800 shadow-xl">
                  <div className="flex items-center gap-5">
                    <div className="relative flex items-center justify-center">
                      <div className="h-20 w-20 rounded-2xl bg-gradient-to-tr from-amber-500 via-pink-500 to-indigo-500 p-0.5 shadow-lg shadow-pink-500/20">
                        <div className="h-full w-full rounded-2xl bg-slate-950 flex flex-col items-center justify-center">
                          <span className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-pink-400">
                            {clip?.viral_score || 85}
                          </span>
                          <span className="text-[10px] font-bold text-slate-400">/ 100</span>
                        </div>
                      </div>
                      <div className="absolute -bottom-2 -right-2 px-2 py-0.5 rounded-md bg-emerald-500 text-[10px] font-black text-slate-950 shadow">
                        {clip?.assessment?.grade || "A+"}
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-base font-extrabold text-white">Opus Virality & Retention Score</h4>
                        <span className="px-2 py-0.5 rounded-full bg-pink-500/10 border border-pink-500/30 text-[10px] font-bold text-pink-300">
                          AI Analyzed
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 mt-1 font-medium">
                        {clip?.assessment?.virality_likelihood || "High Virality Potential (Top 10%)"}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Hook Capture: <strong>{clip?.assessment?.hook_retention_pct || 94}%</strong> &bull; Avg View Duration: <strong>{clip?.assessment?.avg_view_duration_pct || 82}%</strong>
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleRecalculateViralScore}
                    disabled={recalculatingVirality}
                    className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-pink-600 to-indigo-600 text-xs font-bold text-white shadow-lg shadow-pink-600/20 hover:from-pink-500 hover:to-indigo-500 transition disabled:opacity-50 flex items-center gap-2 shrink-0"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${recalculatingVirality ? "animate-spin" : ""}`} />
                    <span>{recalculatingVirality ? "Re-Analyzing Transcript..." : "Recalculate Score"}</span>
                  </button>
                </div>

                {/* Audience Retention Curve Graph */}
                <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-950/60 p-5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="h-4 w-4 text-emerald-400" />
                      <span className="text-xs font-bold text-white uppercase tracking-wider">
                        Second-by-Second Audience Retention Simulation
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-emerald-400">
                      Sweet Spot: {Math.round(clip?.duration || 0)}s Short
                    </span>
                  </div>

                  {/* SVG Chart */}
                  <div className="relative h-32 w-full pt-2">
                    {(() => {
                      const breakdown = clip?.score_breakdown || {};
                      const curve = clip?.retention_curve || breakdown.retention_curve || [];
                      if (!curve || curve.length < 2) {
                        return <div className="text-center py-10 text-xs text-slate-500">Generating retention curve points...</div>;
                      }
                      const maxTime = Math.max(1, clip?.duration || curve[curve.length - 1].timestamp || 60);
                      const pts: any[] = curve.map((p: any) => {
                        const x = Math.min(600, Math.max(0, (p.timestamp / maxTime) * 600));
                        const y = Math.min(100, Math.max(10, 100 - ((p.percentage - 20) / 80) * 85));
                        return { x, y, ...p };
                      });
                      const pathD = `M ${pts.map((p: any) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" L ")}`;
                      const areaD = `M 0,100 L ${pts.map((p: any) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" L ")} L 600,100 Z`;

                      return (
                        <svg viewBox="0 0 600 100" className="w-full h-full overflow-visible" preserveAspectRatio="none">
                          <defs>
                            <linearGradient id="editorCurveGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#10b981" stopOpacity="0.45" />
                              <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                            </linearGradient>
                          </defs>
                          <line x1="0" y1="20" x2="600" y2="20" stroke="#1e293b" strokeDasharray="4 4" strokeWidth="1" />
                          <line x1="0" y1="50" x2="600" y2="50" stroke="#1e293b" strokeDasharray="4 4" strokeWidth="1" />
                          <line x1="0" y1="80" x2="600" y2="80" stroke="#1e293b" strokeDasharray="4 4" strokeWidth="1" />
                          <path d={areaD} fill="url(#editorCurveGrad)" />
                          <path d={pathD} fill="none" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                          {pts.filter(p => p.type === "hook" || p.type === "spike" || p.type === "payoff").map((pt, idx) => (
                            <g key={idx}>
                              <circle cx={pt.x} cy={pt.y} r="4" fill="#10b981" stroke="#020617" strokeWidth="2" />
                              {pt.label && (
                                <text x={pt.x} y={Math.max(14, pt.y - 8)} textAnchor="middle" fill="#94a3b8" fontSize="9" fontWeight="bold">
                                  {pt.label}
                                </text>
                              )}
                            </g>
                          ))}
                        </svg>
                      );
                    })()}
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-slate-800/60 font-mono">
                    <span>0:00 (Hook Launch: 100%)</span>
                    <span>Mid-Point: Twists & B-Roll Overlays</span>
                    <span>{Math.round(clip?.duration || 0)}s (Punchline Payoff)</span>
                  </div>
                </div>

                {/* 5-Factor Score Breakdown */}
                <div className="space-y-3">
                  <h5 className="text-xs font-bold text-white uppercase tracking-wider">Retention Score Breakdown (5 Factors)</h5>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    {[
                      {
                        title: "1. Curiosity Hook Strength",
                        score: clip?.score_breakdown?.hook_strength?.score ?? 26,
                        max: 30,
                        desc: clip?.score_breakdown?.hook_strength?.desc || "High-retention question/intrigue opener",
                        color: "from-pink-500 to-purple-500"
                      },
                      {
                        title: "2. Punchline & Climax Payoff",
                        score: clip?.score_breakdown?.punchline_and_payoff?.score ?? 22,
                        max: 25,
                        desc: clip?.score_breakdown?.punchline_and_payoff?.desc || "Clear narrative closure and payoff",
                        color: "from-amber-500 to-pink-500"
                      },
                      {
                        title: "3. Conversational Contrast & Twists",
                        score: clip?.score_breakdown?.dialogue_and_contrast?.score ?? 13,
                        max: 15,
                        desc: clip?.score_breakdown?.dialogue_and_contrast?.desc || "Debate dynamics, twists & concrete figures",
                        color: "from-indigo-500 to-cyan-500"
                      },
                      {
                        title: "4. Speech Cadence & Pacing",
                        score: clip?.score_breakdown?.pacing_and_density?.score ?? 13,
                        max: 15,
                        desc: clip?.score_breakdown?.pacing_and_density?.desc || "Crisp short-form speed (140-180 WPM)",
                        color: "from-emerald-500 to-teal-500"
                      },
                      {
                        title: "5. Platform Duration Fit",
                        score: clip?.score_breakdown?.platform_duration_fit?.score ?? 14,
                        max: 15,
                        desc: clip?.score_breakdown?.platform_duration_fit?.desc || "Optimal length for algorithm push",
                        color: "from-violet-500 to-indigo-500"
                      }
                    ].map((factor, idx) => (
                      <div key={idx} className="p-3.5 rounded-xl border border-slate-800 bg-slate-950/60 space-y-2">
                        <div className="flex items-center justify-between font-semibold">
                          <span className="text-slate-200">{factor.title}</span>
                          <span className="font-mono text-emerald-400 font-bold">{factor.score} / {factor.max}</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full bg-gradient-to-r ${factor.color}`}
                            style={{ width: `${Math.min(100, Math.round((factor.score / factor.max) * 100))}%` }}
                          />
                        </div>
                        <p className="text-[10px] text-slate-400 line-clamp-1">{factor.desc}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* AI Virality Reasoning & Actionable Tips */}
                {clip?.reason && (
                  <div className="p-4 rounded-xl border border-slate-800 bg-slate-950/80 space-y-2 text-xs">
                    <span className="font-bold text-white flex items-center gap-1.5">
                      💡 <span>Why AI Selected This Clip</span>
                    </span>
                    <p className="text-slate-300 leading-relaxed text-[11px]">{clip.reason}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Schedule Modal */}
        {showScheduleModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4">
            <div className="w-full max-w-lg rounded-3xl border border-slate-800 bg-slate-900 p-6 sm:p-7 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Calendar className="h-5 w-5 text-pink-400" />
                  <span>Schedule Auto-Publish</span>
                </h3>
                <button
                  type="button"
                  onClick={handleGenerateScheduleAi}
                  disabled={generatingScheduleAi}
                  className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-pink-500/20 to-purple-500/20 border border-pink-500/40 text-pink-300 hover:text-white hover:bg-pink-500/30 text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
                  title="Generate viral title, description, and hashtags based on this clip's transcript"
                >
                  <Sparkles className={`h-3.5 w-3.5 text-pink-400 ${generatingScheduleAi ? "animate-spin" : ""}`} />
                  <span>{generatingScheduleAi ? "Writing with AI..." : "✨ AI Auto-Write"}</span>
                </button>
              </div>

              {/* Platform Selector */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-950 border border-slate-800">
                <button
                  type="button"
                  onClick={() => setSchedulePlatform("youtube")}
                  className={`py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 ${
                    schedulePlatform === "youtube"
                      ? "bg-red-600 text-white shadow-md shadow-red-900/30"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <span>🔴 YouTube Shorts</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSchedulePlatform("instagram")}
                  className={`py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 ${
                    schedulePlatform === "instagram"
                      ? "bg-gradient-to-r from-purple-600 to-pink-600 text-white shadow-md shadow-pink-900/30"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <span>📸 Instagram Reels</span>
                </button>
              </div>

              <form onSubmit={handleSchedulePost} className="space-y-4 text-xs">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-slate-300 font-semibold">
                      Post Title ({schedulePlatform === "youtube" ? "with #Shorts" : "with #Reels"})
                    </label>
                    <span className="text-[10px] text-slate-500">{scheduleTitle.length}/100</span>
                  </div>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={scheduleTitle}
                    onChange={(e) => setScheduleTitle(e.target.value)}
                    placeholder="e.g. The #1 Secret to Master Stamina #Shorts"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-white outline-none focus:border-pink-500 transition"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-slate-300 font-semibold">AI Video Caption & Description</label>
                    <span className="text-[10px] text-slate-500">{scheduleDescription.length}/5000</span>
                  </div>
                  <textarea
                    rows={4}
                    value={scheduleDescription}
                    onChange={(e) => setScheduleDescription(e.target.value)}
                    placeholder="Provide video summary, timestamps, and creator call-to-action..."
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-white outline-none focus:border-pink-500 transition resize-none leading-relaxed font-sans"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-slate-300 font-semibold">Publish Date & Time (Your Local Time)</label>
                    <span className="text-[10px] text-pink-400 font-medium">Quick Presets:</span>
                  </div>

                  {/* One-Click Quick Time Presets */}
                  <div className="flex flex-wrap items-center gap-1.5 pb-1">
                    {[
                      { label: "+15 Min", mins: 15 },
                      { label: "+1 Hour", mins: 60 },
                      { label: "+3 Hours", mins: 180 },
                      { label: "Today 6 PM", targetHour: 18 },
                      { label: "Today 8 PM", targetHour: 20 },
                      { label: "Tomorrow 11 AM", tomorrowHour: 11 },
                    ].map((preset, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          const now = new Date();
                          if (preset.mins) {
                            now.setMinutes(now.getMinutes() + preset.mins);
                          } else if (preset.targetHour !== undefined) {
                            now.setHours(preset.targetHour, 0, 0, 0);
                            if (now.getTime() <= Date.now()) {
                              now.setDate(now.getDate() + 1);
                            }
                          } else if (preset.tomorrowHour !== undefined) {
                            now.setDate(now.getDate() + 1);
                            now.setHours(preset.tomorrowHour, 0, 0, 0);
                          }
                          const localIso = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
                          setScheduledDateTime(localIso);
                        }}
                        className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/60 text-[11px] font-medium transition"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <input
                        type="datetime-local"
                        required
                        value={scheduledDateTime}
                        onChange={(e) => setScheduledDateTime(e.target.value)}
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-white outline-none focus:border-pink-500 transition text-xs font-mono"
                      />
                    </div>

                    <div>
                      <select
                        value={scheduleQuality}
                        onChange={(e: any) => setScheduleQuality(e.target.value)}
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-white outline-none focus:border-pink-500 transition cursor-pointer font-bold text-amber-300"
                      >
                        <option value="4k">✨ 4K Ultra HD (2160x3840)</option>
                        <option value="1080p">1080p Full HD (1080x1920)</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Tags (Comma-Separated)</label>
                    <input
                      type="text"
                      value={scheduleTags}
                      onChange={(e) => setScheduleTags(e.target.value)}
                      placeholder="#shorts,#viral,#trending"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-white outline-none focus:border-pink-500 transition"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">YouTube Visibility</label>
                    <select
                      value={schedulePrivacy}
                      onChange={(e: any) => setSchedulePrivacy(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-white outline-none focus:border-pink-500 transition cursor-pointer"
                    >
                      <option value="public">🌐 Public (Instant Viral Reach)</option>
                      <option value="unlisted">🔗 Unlisted (Review Before Public)</option>
                      <option value="private">🔒 Private (Only Channel Owner)</option>
                    </select>
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 text-[11px] text-slate-400 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>Durable background queue will automatically upload in 4K at the scheduled time even if you close the browser.</span>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setShowScheduleModal(false)}
                    className="px-4 py-2 rounded-xl text-slate-400 hover:bg-slate-800 transition font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={scheduling}
                    className="px-5 py-2 rounded-xl bg-gradient-to-r from-pink-600 to-indigo-600 font-bold text-white hover:from-pink-500 hover:to-indigo-500 transition disabled:opacity-50 flex items-center gap-2 shadow-lg shadow-pink-600/20"
                  >
                    <Calendar className="h-4 w-4" />
                    <span>{scheduling ? "Scheduling..." : "Schedule Auto-Publish"}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
        {/* Multi-Platform Posting Packages Modal */}
        {showPackageModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
            <div className="w-full max-w-2xl rounded-3xl border border-slate-800 bg-slate-900 p-6 sm:p-7 shadow-2xl space-y-5 max-h-[90vh] flex flex-col">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-xl bg-pink-500/20 border border-pink-500/30 flex items-center justify-center text-pink-400">
                    <Package className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-white">Multi-Platform Ready-to-Post Packages</h3>
                    <p className="text-xs text-slate-400">Tailored copy formatted for each platform's character limits & hashtag algorithms</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowPackageModal(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:text-white hover:bg-slate-800"
                >
                  ✕
                </button>
              </div>

              {loadingPackage || !publishPackage ? (
                <div className="py-16 text-center text-xs text-slate-400">
                  <div className="h-6 w-6 animate-spin rounded-full border-2 border-pink-500 border-t-transparent mx-auto mb-2" />
                  <span>Assembling viral social payloads...</span>
                </div>
              ) : (
                <div className="space-y-4 flex-1 overflow-y-auto pr-1">
                  {/* Platform Nav Tabs */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-800 text-xs font-semibold">
                    {[
                      { id: "tiktok", label: "📱 TikTok" },
                      { id: "instagram", label: "📸 Instagram Reels" },
                      { id: "linkedin", label: "💼 LinkedIn" },
                      { id: "twitter", label: "🐦 X (Twitter)" },
                      { id: "youtube", label: "🔴 YouTube Shorts" }
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        onClick={() => setSelectedPlatformTab(tab.id)}
                        className={`px-3 py-2 rounded-xl whitespace-nowrap transition ${
                          selectedPlatformTab === tab.id
                            ? "bg-indigo-600 text-white shadow"
                            : "text-slate-400 hover:text-white hover:bg-slate-800"
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {/* Active Platform Content */}
                  {publishPackage[selectedPlatformTab] && (
                    <div className="space-y-4 pt-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400 font-mono">
                          Characters: {publishPackage[selectedPlatformTab].post_text.length} / {publishPackage[selectedPlatformTab].character_limit} max
                        </span>
                        <button
                          onClick={() => copyToClipboard(publishPackage[selectedPlatformTab].post_text, `pkg_${selectedPlatformTab}`)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-pink-600 font-bold text-white shadow hover:bg-pink-500 transition"
                        >
                          {copiedKey === `pkg_${selectedPlatformTab}` ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-white" />
                              <span>Copied to Clipboard!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>Copy Full Post Text</span>
                            </>
                          )}
                        </button>
                      </div>

                      {/* Post Textarea Preview */}
                      <div className="relative">
                        <textarea
                          readOnly
                          rows={8}
                          value={publishPackage[selectedPlatformTab].post_text}
                          className="w-full rounded-2xl border border-slate-700 bg-slate-950 p-4 text-xs text-white font-sans leading-relaxed outline-none resize-none"
                        />
                      </div>

                      {/* Hook & Hashtags Breakdown */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div className="p-3 rounded-xl border border-slate-800 bg-slate-950/60 space-y-1">
                          <span className="text-[10px] uppercase font-bold text-slate-500">Opening Hook</span>
                          <p className="text-slate-300 font-medium line-clamp-2">&ldquo;{publishPackage[selectedPlatformTab].hook}&rdquo;</p>
                        </div>
                        <div className="p-3 rounded-xl border border-slate-800 bg-slate-950/60 space-y-1">
                          <span className="text-[10px] uppercase font-bold text-slate-500">Platform Hashtags</span>
                          <p className="text-pink-400 font-mono text-[11px] line-clamp-2">{publishPackage[selectedPlatformTab].hashtags}</p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowPackageModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:bg-slate-800 transition"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
