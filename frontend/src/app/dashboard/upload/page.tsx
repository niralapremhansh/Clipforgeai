"use client";

import React, { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import DashboardLayout from "../../../components/DashboardLayout";
import api from "../../../lib/api";
import {
  UploadCloud,
  FileVideo,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Sparkles,
  Clock,
  Layers,
  Link2,
  Youtube,
  ShieldCheck,
  FileText,
  Trash2,
  Zap,
  Globe,
  Gauge
} from "lucide-react";

export default function VideoUploadPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cookieInputRef = useRef<HTMLInputElement>(null);

  const [uploadMode, setUploadMode] = useState<"file" | "url">("file");
  const [urlInput, setUrlInput] = useState("");
  const [importingUrl, setImportingUrl] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);

  // Fast GPU Auto-Transcription settings
  const [autoTranscribe, setAutoTranscribe] = useState(true);
  const [selectedLanguage, setSelectedLanguage] = useState("auto");
  const [speedMode, setSpeedMode] = useState<"fast" | "balanced" | "accurate">("balanced");

  // YouTube Anti-Bot Cookies state
  const [cookiesConfigured, setCookiesConfigured] = useState(false);
  const [cookiesByteSize, setCookiesByteSize] = useState(0);
  const [uploadingCookies, setUploadingCookies] = useState(false);
  const [cookieSuccessMsg, setCookieSuccessMsg] = useState("");

  useEffect(() => {
    checkCookiesStatus();
  }, []);

  const checkCookiesStatus = async () => {
    try {
      const res = await api.get("/projects/cookies/status");
      setCookiesConfigured(res.data.configured);
      setCookiesByteSize(res.data.size_bytes || 0);
    } catch {
      // transient ignore
    }
  };

  const handleCookieUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || !e.target.files[0]) return;
    const file = e.target.files[0];
    const formData = new FormData();
    formData.append("file", file);

    setUploadingCookies(true);
    setCookieSuccessMsg("");
    setError("");

    try {
      const res = await api.post("/projects/cookies", formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      setCookiesConfigured(true);
      setCookiesByteSize(res.data.size_bytes || file.size);
      setCookieSuccessMsg("YouTube cookies.txt uploaded successfully! Bot detection bypassed.");
    } catch (err: any) {
      setError(err.response?.data?.detail || "Failed to upload cookies.txt file.");
    } finally {
      setUploadingCookies(false);
      if (cookieInputRef.current) cookieInputRef.current.value = "";
    }
  };

  const handleRemoveCookies = async () => {
    try {
      await api.delete("/projects/cookies");
      setCookiesConfigured(false);
      setCookiesByteSize(0);
      setCookieSuccessMsg("Cookies removed. yt-dlp will use mobile player clients.");
    } catch (err: any) {
      alert("Failed to remove cookies");
    }
  };

  const handleUrlImport = async (e: React.FormEvent) => {
    e.preventDefault();
    let cleanedUrl = urlInput.trim();
    if (!cleanedUrl) {
      setError("Please enter a valid YouTube, Twitch, Instagram, or video URL.");
      return;
    }

    // Auto-detect and normalize URL format (handles missing https://, share text, etc.)
    const match = cleanedUrl.match(/https?:\/\/[^\s"'<>]+/);
    if (match) {
      cleanedUrl = match[0];
    } else if (!cleanedUrl.startsWith("http://") && !cleanedUrl.startsWith("https://")) {
      cleanedUrl = `https://${cleanedUrl}`;
    }

    setError("");
    setImportingUrl(true);

    try {
      const res = await api.post(
        "/projects/import-url",
        {
          url: cleanedUrl,
          title: title.trim() || undefined,
          description: description.trim() || undefined,
          auto_transcribe: autoTranscribe,
          language: selectedLanguage === "auto" ? null : selectedLanguage,
          speed_mode: speedMode,
        },
        {
          timeout: 600000, // 10 minutes timeout for video download & probe
        }
      );

      // Redirect immediately to project workspace
      router.push(`/dashboard/projects/${res.data.id}`);
    } catch (err: any) {
      console.error("URL Import error", err);
      let errorMsg = "Video import failed. Please verify the URL is public and valid.";

      if (err.code === "ECONNABORTED" || err.message?.includes("timeout")) {
        errorMsg = "Download timed out. The video file is large or your network connection is slow. Please try again or download the video and upload it directly.";
      } else if (err.response?.data?.detail) {
        errorMsg = err.response.data.detail;
      } else if (!err.response) {
        errorMsg = "Unable to reach server. Please check your network connection and try again.";
      }

      setError(errorMsg);
      setImportingUrl(false);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelected(e.dataTransfer.files[0]);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFileSelected(e.target.files[0]);
    }
  };

  const handleFileSelected = (file: File) => {
    setError("");
    const validExts = [".mp4", ".mov", ".mkv", ".webm", ".avi", ".m4v"];
    const fileExt = "." + file.name.split(".").pop()?.toLowerCase();

    if (!validExts.includes(fileExt)) {
      setError(`Unsupported format (${fileExt}). Please select an MP4, MOV, MKV, or WebM video.`);
      return;
    }

    if (file.size > 500 * 1024 * 1024) {
      setError("File exceeds 500 MB limit. Please select a smaller video file.");
      return;
    }

    setSelectedFile(file);
    if (!title) {
      setTitle(file.name.replace(/\.[^/.]+$/, "").replace(/[_-]/g, " "));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setError("Please select a video file to upload.");
      return;
    }

    setError("");
    setUploading(true);
    setUploadProgress(0);

    const formData = new FormData();
    formData.append("file", selectedFile);
    if (title.trim()) formData.append("title", title.trim());
    if (description.trim()) formData.append("description", description.trim());
    formData.append("auto_transcribe", String(autoTranscribe));
    if (selectedLanguage !== "auto") {
      formData.append("language", selectedLanguage);
    }
    formData.append("speed_mode", speedMode);

    try {
      const res = await api.post("/projects/upload", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
        timeout: 600000, // 10 minutes timeout for file upload
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            setUploadProgress(percentCompleted);
          }
        },
      });

      // Redirect immediately to project workspace
      router.push(`/dashboard/projects/${res.data.id}`);
    } catch (err: any) {
      console.error("Upload error", err);
      setError(err.response?.data?.detail || "Video upload failed. Please try again.");
      setUploading(false);
      setUploadProgress(null);
    }
  };

  const renderTranscriptionSettings = () => (
    <div className="rounded-2xl border border-indigo-500/20 bg-indigo-950/20 p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400 shrink-0">
            <Zap className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-white flex items-center gap-2">
              <span>Auto-Speech Transcription</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-400 border border-emerald-500/20">
                ⚡ GPU Fast &lt; 2 mins
              </span>
            </h4>
            <p className="text-xs text-slate-400">
              High-accuracy whisper transcription begins automatically as soon as media arrives.
            </p>
          </div>
        </div>

        <label className="relative inline-flex items-center cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={autoTranscribe}
            onChange={(e) => setAutoTranscribe(e.target.checked)}
            className="sr-only peer"
          />
          <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
        </label>
      </div>

      {autoTranscribe && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-indigo-500/10">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 text-indigo-400" />
              <span>Language Detection</span>
            </label>
            <select
              value={selectedLanguage}
              onChange={(e) => setSelectedLanguage(e.target.value)}
              className="block w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none"
            >
              <option value="auto">🌐 Auto-Detect Language (99% Accurate)</option>
              <option value="hi">Hindi / Hinglish (hi)</option>
              <option value="en">English (en)</option>
              <option value="es">Spanish (es)</option>
              <option value="fr">French (fr)</option>
              <option value="de">German (de)</option>
              <option value="pt">Portuguese (pt)</option>
              <option value="it">Italian (it)</option>
              <option value="ja">Japanese (ja)</option>
              <option value="ko">Korean (ko)</option>
              <option value="zh">Chinese (zh)</option>
              <option value="ru">Russian (ru)</option>
              <option value="ar">Arabic (ar)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center gap-1.5">
              <Gauge className="h-3.5 w-3.5 text-indigo-400" />
              <span>Speed & Quality Mode</span>
            </label>
            <select
              value={speedMode}
              onChange={(e) => setSpeedMode(e.target.value as any)}
              className="block w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none"
            >
              <option value="balanced">⚡ Balanced (2x Beam, Float16 GPU - &lt; 2 mins)</option>
              <option value="fast">🚀 Maximum Speed (Greedy Beam 1)</option>
              <option value="accurate">🎯 Deep Accuracy (5x Beam Search)</option>
            </select>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-3xl space-y-8">
        <div>
          <h1 className="text-2xl font-extrabold text-white sm:text-3xl tracking-tight">
            Upload Video
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Upload your horizontal video to start automatic transcription, highlight detection & vertical reframing.
          </p>
        </div>

        {error && (
          <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-4 text-xs text-red-400 space-y-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 shrink-0" />
              <span className="font-semibold">{error}</span>
            </div>
            {(error.toLowerCase().includes("bot") || error.toLowerCase().includes("sign in")) && (
              <div className="mt-2 rounded-lg bg-slate-950/80 p-3 text-slate-300 border border-slate-800 space-y-2">
                <p className="font-medium text-white">💡 How to bypass YouTube's Bot Check in 30 seconds:</p>
                <ol className="list-decimal list-inside space-y-1 text-slate-400 text-[11px]">
                  <li>Install a free browser extension like <span className="text-indigo-400 font-mono">Get cookies.txt locally</span> (for Chrome/Edge/Firefox).</li>
                  <li>Open YouTube in your browser, click the extension icon, and click <span className="text-white font-semibold">Export</span>.</li>
                  <li>Click the button below to upload the exported <span className="text-indigo-400 font-mono">cookies.txt</span> file.</li>
                </ol>
                <button
                  type="button"
                  onClick={() => cookieInputRef.current?.click()}
                  className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 transition"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>Upload cookies.txt Now</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Upload Mode Selector */}
        <div className="flex rounded-2xl border border-slate-800 bg-slate-900/80 p-1.5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setUploadMode("file")}
            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl transition ${
              uploadMode === "file"
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <UploadCloud className="h-4 w-4" />
            <span>Upload Local Video File</span>
          </button>

          <button
            type="button"
            onClick={() => setUploadMode("url")}
            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl transition ${
              uploadMode === "url"
                ? "bg-gradient-to-r from-red-600 to-pink-600 text-white shadow-md shadow-red-600/30"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Youtube className="h-4 w-4" />
            <span>Import YouTube / Twitch URL</span>
          </button>
        </div>

        {uploadMode === "file" ? (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Drag & Drop Upload Zone */}
            <div
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`cursor-pointer rounded-3xl border-2 border-dashed p-8 sm:p-12 text-center transition ${
                dragActive
                  ? "border-indigo-500 bg-indigo-500/10"
                  : selectedFile
                  ? "border-emerald-500/50 bg-slate-900/80"
                  : "border-slate-800 bg-slate-900/40 hover:border-indigo-500/50 hover:bg-slate-900/60"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="video/*,.mp4,.mov,.mkv,.webm,.avi"
                onChange={handleFileInput}
                className="hidden"
              />

              {selectedFile ? (
                <div className="space-y-3">
                  <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-400">
                    <CheckCircle2 className="h-7 w-7" />
                  </div>
                  <div>
                    <p className="text-base font-bold text-white">{selectedFile.name}</p>
                    <p className="text-xs text-slate-400 mt-1">
                      {(selectedFile.size / (1024 * 1024)).toFixed(1)} MB &bull; Ready to process
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedFile(null);
                    }}
                    className="text-xs text-indigo-400 hover:underline pt-2"
                  >
                    Change selected video
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-600/15 text-indigo-400 border border-indigo-500/30">
                    <UploadCloud className="h-8 w-8" />
                  </div>
                  <div>
                    <p className="text-base font-bold text-white">
                      Click to upload or drag & drop video
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      MP4, MOV, MKV, or WebM up to 500 MB (16:9 Landscape footage recommended)
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Video Metadata Form Fields */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Project Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Startup Growth Podcast #42"
                  className="block w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Description / Notes (Optional)
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Key talking points: customer acquisition, churn, and viral loops..."
                  className="block w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none"
                />
              </div>
            </div>

            {/* Progress Bar (during upload) */}
            {uploadProgress !== null && (
              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-2">
                <div className="flex justify-between items-center text-xs font-semibold">
                  <span className="text-white">
                    {uploadProgress === 100 ? "Probing metadata with ffprobe..." : "Uploading video stream..."}
                  </span>
                  <span className="text-indigo-400">{uploadProgress}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-indigo-500 to-pink-500 transition-all duration-200"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            {/* AI Auto-Transcription Settings Card */}
            {renderTranscriptionSettings()}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={!selectedFile || uploading}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-pink-600 py-3.5 px-4 text-sm font-bold text-white shadow-lg shadow-indigo-600/25 hover:from-indigo-500 hover:to-pink-500 transition disabled:opacity-50"
            >
              {uploading ? (
                <div className="flex items-center gap-2">
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  <span>Processing Upload...</span>
                </div>
              ) : (
                <>
                  <span>Continue to Project Studio</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        ) : (
          <form onSubmit={handleUrlImport} className="space-y-6">
            {/* URL Input Box */}
            <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 sm:p-8 space-y-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-red-500/15 border border-red-500/30 flex items-center justify-center text-red-400">
                  <Link2 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Direct Video URL Ingestion</h3>
                  <p className="text-xs text-slate-400">Enter a public YouTube video, Shorts, Twitch clip, or direct MP4 link</p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Video URL <span className="text-red-400">*</span>
                </label>
                <input
                  type="url"
                  required
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=... or https://clips.twitch.tv/..."
                  className="block w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-white placeholder-slate-500 focus:border-red-500 focus:ring-1 focus:ring-red-500 outline-none font-mono"
                />
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 text-xs text-slate-400 space-y-1">
                <div className="flex items-center gap-1.5 text-slate-300 font-semibold">
                  <Sparkles className="h-3.5 w-3.5 text-red-400" />
                  <span>High-Speed yt-dlp Engine</span>
                </div>
                <p>
                  Downloads best-available 1080p video with pristine AAC audio stream locally. Automatically filtered for duration safety and metadata probed with ffprobe.
                </p>
              </div>

              {/* YouTube Anti-Bot & Cookies Manager Widget */}
              <div className="rounded-2xl border border-slate-800 bg-slate-950/80 p-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs">
                    <ShieldCheck className={`h-4 w-4 ${cookiesConfigured ? "text-emerald-400" : "text-indigo-400"}`} />
                    <span className="font-semibold text-white">YouTube Anti-Bot Protection</span>
                    {cookiesConfigured ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-400 border border-emerald-500/20">
                        cookies.txt Active ({(cookiesByteSize / 1024).toFixed(1)} KB)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/10 px-2 py-0.5 text-[10px] font-semibold text-indigo-400 border border-indigo-500/20">
                        Multi-Client Auto Bypass Active
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      ref={cookieInputRef}
                      type="file"
                      accept=".txt"
                      onChange={handleCookieUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingCookies}
                      onClick={() => cookieInputRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:text-white hover:border-slate-600 transition disabled:opacity-50"
                    >
                      <FileText className="h-3 w-3 text-indigo-400" />
                      <span>{uploadingCookies ? "Uploading..." : cookiesConfigured ? "Replace cookies.txt" : "Upload cookies.txt"}</span>
                    </button>
                    {cookiesConfigured && (
                      <button
                        type="button"
                        onClick={handleRemoveCookies}
                        title="Remove cookies.txt"
                        className="rounded-lg border border-red-900/30 bg-red-950/40 p-1 text-red-400 hover:text-red-300 hover:border-red-700/50 transition"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>

                {cookieSuccessMsg && (
                  <p className="text-xs text-emerald-400 font-medium">{cookieSuccessMsg}</p>
                )}

                <p className="text-[11px] text-slate-500 leading-relaxed">
                  ClipForge AI uses multi-tiered Android/iOS/TV InnerTube clients and local browser sessions to bypass YouTube bot checks automatically. If a specific video asks you to confirm you're not a bot, export <code className="text-indigo-400">cookies.txt</code> using a Chrome/Edge extension and click upload above.
                </p>
              </div>
            </div>

            {/* Video Metadata Form Fields */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Project Title (Optional)
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Will auto-populate from video title if left empty"
                  className="block w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Description / Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Repurposing notes..."
                  className="block w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none"
                />
              </div>
            </div>

            {/* AI Auto-Transcription Settings Card */}
            {renderTranscriptionSettings()}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={!urlInput.trim() || importingUrl}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-red-600 via-pink-600 to-indigo-600 py-3.5 px-4 text-sm font-bold text-white shadow-lg shadow-red-600/25 hover:opacity-95 transition disabled:opacity-50"
            >
              {importingUrl ? (
                <div className="flex items-center gap-2">
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  <span>Downloading & Probing Stream with yt-dlp...</span>
                </div>
              ) : (
                <>
                  <span>Import & Open Studio</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </DashboardLayout>
  );
}
