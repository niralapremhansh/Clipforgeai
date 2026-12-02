"use client";

import React, { useEffect, useState, useRef } from "react";
import DashboardLayout from "../../../components/DashboardLayout";
import api from "../../../lib/api";
import { Palette, Sparkles, Check, Save, Upload } from "lucide-react";

export default function BrandKitPage() {
  const [brandName, setBrandName] = useState("My Brand Studio");
  const [primaryColor, setPrimaryColor] = useState("#6366F1");
  const [secondaryColor, setSecondaryColor] = useState("#EC4899");
  const [fontFamily, setFontFamily] = useState("Inter");
  const [watermarkText, setWatermarkText] = useState("@mychannel");
  const [watermarkPosition, setWatermarkPosition] = useState("top-right");
  const [watermarkSize, setWatermarkSize] = useState(28);
  const [watermarkOpacity, setWatermarkOpacity] = useState(70);
  const [watermarkColor, setWatermarkColor] = useState("#FFFFFF");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [customFonts, setCustomFonts] = useState<string[]>([]);
  const [uploadingFont, setUploadingFont] = useState(false);
  const fontInputRef = useRef<HTMLInputElement>(null);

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
      setFontFamily(uploadedName);
      alert(`Font "${uploadedName}" uploaded and saved to your Brand Kit!`);
    } catch (err: any) {
      alert(err.response?.data?.detail || "Font upload failed. Ensure it is a valid .ttf or .otf file.");
    } finally {
      setUploadingFont(false);
      if (fontInputRef.current) fontInputRef.current.value = "";
    }
  };

  useEffect(() => {
    async function loadBrandKit() {
      try {
        const res = await api.get("/brand-kit");
        if (res.data) {
          setBrandName(res.data.brand_name || "My Brand Studio");
          setPrimaryColor(res.data.primary_color || "#6366F1");
          setSecondaryColor(res.data.secondary_color || "#EC4899");
          setFontFamily(res.data.font_family || "Inter");
          setWatermarkText(res.data.watermark_text || "@mychannel");
          setWatermarkPosition(res.data.watermark_position || "top-right");
          setWatermarkSize(res.data.watermark_size || 28);
          setWatermarkOpacity(res.data.watermark_opacity ?? 70);
          setWatermarkColor(res.data.watermark_color || "#FFFFFF");
        }
      } catch (e) {
        console.error("Failed to load brand kit", e);
      }
    }
    loadBrandKit();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      await api.put("/brand-kit", {
        brand_name: brandName,
        primary_color: primaryColor,
        secondary_color: secondaryColor,
        font_family: fontFamily,
        watermark_text: watermarkText,
        watermark_position: watermarkPosition,
        watermark_size: watermarkSize,
        watermark_opacity: watermarkOpacity,
        watermark_color: watermarkColor
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (e) {
      alert("Failed to save brand kit");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-8 max-w-4xl">
        <div className="border-b border-slate-800 pb-5">
          <h1 className="text-2xl font-extrabold text-white sm:text-3xl tracking-tight">
            Brand Kit & Typography Presets
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Define your unique creator identity, colors, watermarks, and subtitle styling templates.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
          {/* Left Form: 7 cols */}
          <form onSubmit={handleSave} className="md:col-span-7 rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-5">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Brand / Studio Name</label>
              <input
                type="text"
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-xs text-white outline-none focus:border-indigo-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Primary Brand Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="h-9 w-12 rounded-lg bg-transparent border border-slate-700 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Accent Highlight Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={secondaryColor}
                    onChange={(e) => setSecondaryColor(e.target.value)}
                    className="h-9 w-12 rounded-lg bg-transparent border border-slate-700 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={secondaryColor}
                    onChange={(e) => setSecondaryColor(e.target.value)}
                    className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white font-mono"
                  />
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-300">Default Font Family</label>
                <button
                  type="button"
                  onClick={() => fontInputRef.current?.click()}
                  disabled={uploadingFont}
                  className="text-xs text-pink-400 hover:underline flex items-center gap-1 font-semibold"
                >
                  <Upload className="h-3 w-3" />
                  <span>{uploadingFont ? "Uploading..." : "Upload Custom Font (.TTF / .OTF)"}</span>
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
                value={fontFamily}
                onChange={(e) => setFontFamily(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-xs text-white outline-none focus:border-indigo-500"
              >
                <option value="Inter">Inter (SaaS & Modern)</option>
                <option value="Arial">Arial (Universal)</option>
                <option value="Roboto">Roboto</option>
                <option value="Noto Sans Devanagari">Noto Sans Devanagari (Hindi Unicode)</option>
                {customFonts.map((cf, idx) => (
                  <option key={idx} value={cf}>{cf} (Custom Font)</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Video Watermark Handle (Anti-Copy)</label>
              <input
                type="text"
                value={watermarkText}
                onChange={(e) => setWatermarkText(e.target.value)}
                placeholder="@mychannel"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-xs text-white outline-none focus:border-indigo-500"
              />
            </div>

            {/* Watermark Adjuster Controls */}
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-300">
                Watermark Adjuster
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="text-slate-400 block">Position</span>
                  <select
                    value={watermarkPosition}
                    onChange={(e) => setWatermarkPosition(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-white outline-none"
                  >
                    <option value="top-right">Top Right</option>
                    <option value="top-left">Top Left</option>
                    <option value="bottom-right">Bottom Right</option>
                    <option value="bottom-left">Bottom Left</option>
                    <option value="center">Center</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-slate-400 block">Color</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={watermarkColor}
                      onChange={(e) => setWatermarkColor(e.target.value)}
                      className="h-9 w-12 rounded-lg bg-slate-900 border border-slate-700 cursor-pointer"
                    />
                    <span className="font-mono text-[11px] text-slate-300">{watermarkColor}</span>
                  </div>
                </label>

                <label className="space-y-1">
                  <span className="text-slate-400 block">Size: <strong className="text-white">{watermarkSize}px</strong></span>
                  <input
                    type="range"
                    min={16}
                    max={56}
                    value={watermarkSize}
                    onChange={(e) => setWatermarkSize(Number(e.target.value))}
                    className="w-full accent-indigo-500"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-slate-400 block">Opacity: <strong className="text-white">{watermarkOpacity}%</strong></span>
                  <input
                    type="range"
                    min={15}
                    max={100}
                    value={watermarkOpacity}
                    onChange={(e) => setWatermarkOpacity(Number(e.target.value))}
                    className="w-full accent-indigo-500"
                  />
                </label>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-xs font-bold text-white shadow hover:bg-indigo-500 transition disabled:opacity-50"
            >
              {saving ? (
                "Saving..."
              ) : saved ? (
                <>
                  <Check className="h-4 w-4 text-emerald-400" />
                  <span>Brand Kit Saved!</span>
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  <span>Save Brand Kit</span>
                </>
              )}
            </button>
          </form>

          {/* Right Preview: 5 cols */}
          <div className="md:col-span-5 rounded-2xl border border-slate-800 bg-slate-900/60 p-6 flex flex-col justify-center items-center text-center space-y-4">
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Live Video Watermark Preview</h4>

            <div className="relative w-52 h-80 rounded-2xl border-4 border-slate-800 bg-black flex flex-col justify-between p-4 overflow-hidden shadow-2xl">
              {/* Background Glow */}
              <div
                className="absolute inset-0 opacity-20"
                style={{
                  background: `radial-gradient(circle at center, ${primaryColor}, transparent)`
                }}
              />

              {/* Watermark Tag positioned dynamically */}
              <div
                className={`absolute inset-x-3 top-3 bottom-12 z-20 pointer-events-none flex ${
                  watermarkPosition === "top-left"
                    ? "items-start justify-start"
                    : watermarkPosition === "top-right"
                    ? "items-start justify-end"
                    : watermarkPosition === "bottom-left"
                    ? "items-end justify-start"
                    : watermarkPosition === "bottom-right"
                    ? "items-end justify-end"
                    : "items-center justify-center"
                }`}
              >
                <span
                  className="font-mono bg-black/50 px-2 py-0.5 rounded border border-slate-700/60"
                  style={{
                    color: watermarkColor,
                    opacity: watermarkOpacity / 100,
                    fontSize: `${Math.max(9, Math.round(watermarkSize * 0.36))}px`,
                  }}
                >
                  {watermarkText || "@brand"}
                </span>
              </div>
              <div />

              {/* Sample Subtitle Banner */}
              <div className="relative z-10 text-center">
                <div className="inline-block px-2.5 py-1 rounded bg-black/80 backdrop-blur-sm border border-slate-800">
                  <p
                    className="text-xs font-extrabold uppercase"
                    style={{
                      fontFamily: fontFamily,
                      color: primaryColor
                    }}
                  >
                    <span>{brandName} </span>
                    <span style={{ color: secondaryColor }}>HIGHLIGHTS</span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
