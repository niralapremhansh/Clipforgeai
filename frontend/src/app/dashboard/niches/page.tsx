"use client";

import React, { useEffect, useState } from "react";
import DashboardLayout from "../../../components/DashboardLayout";
import api from "../../../lib/api";
import {
  Flame,
  Radio,
  Sparkles,
  Save,
  RefreshCw,
  Plus,
  Trash2,
  Play,
  CheckCircle2,
  Loader2,
  Tv,
} from "lucide-react";

export default function NichesAndStreamsPage() {
  const [activeTab, setActiveTab] = useState<"niches" | "streams">("niches");
  const [niches, setNiches] = useState<any[]>([]);
  const [selectedNicheId, setSelectedNicheId] = useState<string>("gaming");
  const [playbookDraft, setPlaybookDraft] = useState<string>("");
  const [savingPlaybook, setSavingPlaybook] = useState(false);
  const [researching, setResearching] = useState(false);
  const [trendMessage, setTrendMessage] = useState<string | null>(null);

  // Streams
  const [streams, setStreams] = useState<any[]>([]);
  const [newStreamUrl, setNewStreamUrl] = useState("");
  const [newStreamNiche, setNewStreamNiche] = useState("gaming");
  const [addingStream, setAddingStream] = useState(false);
  const [scanningId, setScanningId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    try {
      setLoading(true);
      const [nRes, sRes] = await Promise.all([
        api.get("/niches").catch(() => ({ data: [] })),
        api.get("/streams").catch(() => ({ data: [] })),
      ]);
      const nList = nRes.data || [];
      setNiches(nList);
      setStreams(sRes.data || []);
      const active = nList.find((n: any) => n.id === selectedNicheId) || nList[0];
      if (active) {
        setSelectedNicheId(active.id);
        setPlaybookDraft(active.playbook_text || active.default_playbook || "");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const currentNiche = niches.find((n) => n.id === selectedNicheId);

  const handleSelectNiche = (n: any) => {
    setSelectedNicheId(n.id);
    setPlaybookDraft(n.playbook_text || n.default_playbook || "");
    setTrendMessage(null);
  };

  const handleSavePlaybook = async () => {
    if (!selectedNicheId) return;
    setSavingPlaybook(true);
    setTrendMessage(null);
    try {
      await api.put(`/niches/${selectedNicheId}/playbook`, {
        playbook_text: playbookDraft,
      });
      setNiches((prev) =>
        prev.map((n) =>
          n.id === selectedNicheId ? { ...n, playbook_text: playbookDraft, customized: true } : n
        )
      );
      setTrendMessage("Playbook saved for your account!");
    } catch (e: any) {
      alert(e?.response?.data?.detail || "Failed to save playbook.");
    } finally {
      setSavingPlaybook(false);
    }
  };

  const handleResearchTrends = async () => {
    if (!selectedNicheId) return;
    setResearching(true);
    setTrendMessage(null);
    try {
      const res = await api.post(`/niches/${selectedNicheId}/research-trends`);
      const updatedText = res.data.playbook_text;
      setPlaybookDraft(updatedText);
      setNiches((prev) =>
        prev.map((n) =>
          n.id === selectedNicheId
            ? { ...n, playbook_text: updatedText, keywords: res.data.keywords, customized: true }
            : n
        )
      );
      setTrendMessage(
        res.data.used_live_youtube_api
          ? "Trend Research updated from live YouTube Shorts API!"
          : "Trend Playbook refreshed using niche heuristics (connect YouTube for live API search)."
      );
    } catch (e: any) {
      alert(e?.response?.data?.detail || "Trend research failed.");
    } finally {
      setResearching(false);
    }
  };

  const handleAddStream = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStreamUrl.trim()) return;
    setAddingStream(true);
    try {
      const res = await api.post("/streams", {
        channel_url: newStreamUrl.trim(),
        niche_id: newStreamNiche,
      });
      setStreams([res.data, ...streams]);
      setNewStreamUrl("");
    } catch (err: any) {
      alert(err?.response?.data?.detail || "Failed to add stream source.");
    } finally {
      setAddingStream(false);
    }
  };

  const handleScanVod = async (streamId: string) => {
    setScanningId(streamId);
    try {
      const res = await api.post(`/streams/${streamId}/scan-vod`, {}, { timeout: 120000 });
      alert(`VOD imported into project '${res.data?.project?.title}'! Transcription & clip detection started.`);
    } catch (err: any) {
      alert(err?.response?.data?.detail || "VOD scan failed. Check URL or yt-dlp availability.");
    } finally {
      setScanningId(null);
    }
  };

  const handleDeleteStream = async (streamId: string) => {
    try {
      await api.delete(`/streams/${streamId}`);
      setStreams(streams.filter((s) => s.id !== streamId));
    } catch {
      alert("Failed to remove stream source.");
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-5xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <h1 className="text-2xl font-extrabold text-white sm:text-3xl tracking-tight">
              Niche Packs, Trends &amp; Stream Watcher
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Configure AI clipping playbooks per niche, research YouTube Shorts trends, and monitor Twitch / YouTube / Kick streams &amp; VODs.
            </p>
          </div>

          <div className="flex items-center rounded-xl border border-slate-800 bg-slate-900 p-1 text-xs self-start">
            <button
              onClick={() => setActiveTab("niches")}
              className={`px-3.5 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer ${
                activeTab === "niches" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              <Flame className="h-3.5 w-3.5" />
              <span>Niche Packs &amp; Trends</span>
            </button>
            <button
              onClick={() => setActiveTab("streams")}
              className={`px-3.5 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer ${
                activeTab === "streams" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              <Radio className="h-3.5 w-3.5" />
              <span>Stream / VOD Watcher</span>
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-16 text-center text-xs text-slate-400">Loading niche packs &amp; stream sources...</div>
        ) : activeTab === "niches" ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Niche List */}
            <div className="lg:col-span-4 space-y-2.5">
              {niches.map((n) => (
                <button
                  key={n.id}
                  onClick={() => handleSelectNiche(n)}
                  className={`w-full text-left p-4 rounded-2xl border transition cursor-pointer ${
                    selectedNicheId === n.id
                      ? "border-indigo-500 bg-indigo-600/15 text-white"
                      : "border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold">{n.name}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-indigo-300 font-mono">
                      {n.min_seconds}-{n.max_seconds}s
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">{n.description}</p>
                </button>
              ))}
            </div>

            {/* Playbook & Trend Research Editor */}
            <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-4">
              {currentNiche && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                    <div>
                      <h2 className="text-lg font-bold text-white flex items-center gap-2">
                        <Sparkles className="h-4 w-4 text-amber-400" />
                        <span>{currentNiche.name} Playbook</span>
                      </h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Default Layout: <span className="text-white font-mono">{currentNiche.default_layout}</span> &bull; Hashtags:{" "}
                        <span className="text-indigo-300">{(currentNiche.hashtags || []).join(" ")}</span>
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={researching}
                      onClick={handleResearchTrends}
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-pink-600 px-3.5 py-2 text-xs font-bold text-white hover:opacity-90 transition disabled:opacity-50 cursor-pointer"
                    >
                      {researching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                      <span>{researching ? "Researching..." : "Run Trend Research"}</span>
                    </button>
                  </div>

                  {trendMessage && (
                    <div className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>{trendMessage}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1.5">
                    {(currentNiche.keywords || []).map((kw: string) => (
                      <span
                        key={kw}
                        className="px-2.5 py-1 rounded-full bg-slate-950 border border-slate-800 text-[11px] text-indigo-300 font-medium"
                      >
                        #{kw}
                      </span>
                    ))}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Editable AI Scoring &amp; Clipping Playbook
                    </label>
                    <textarea
                      rows={9}
                      value={playbookDraft}
                      onChange={(e) => setPlaybookDraft(e.target.value)}
                      className="w-full rounded-xl bg-slate-950 border border-slate-800 p-3.5 text-xs text-slate-200 font-mono leading-relaxed focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={savingPlaybook}
                      onClick={handleSavePlaybook}
                      className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white transition disabled:opacity-50 cursor-pointer"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>{savingPlaybook ? "Saving..." : "Save Playbook"}</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Add Stream / VOD Form */}
            <form
              onSubmit={handleAddStream}
              className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 flex flex-col sm:flex-row gap-3 items-end"
            >
              <div className="flex-1 w-full">
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Twitch / YouTube / Kick Stream or VOD URL
                </label>
                <input
                  type="url"
                  required
                  value={newStreamUrl}
                  onChange={(e) => setNewStreamUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=... or https://www.twitch.tv/..."
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="w-full sm:w-48">
                <label className="block text-xs font-semibold text-slate-300 mb-1">Niche Pack</label>
                <select
                  value={newStreamNiche}
                  onChange={(e) => setNewStreamNiche(e.target.value)}
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2.5 text-xs text-white"
                >
                  {niches.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.name}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={addingStream}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-5 py-2.5 text-xs font-bold text-white transition cursor-pointer shrink-0"
              >
                <Plus className="h-4 w-4" />
                <span>{addingStream ? "Adding..." : "Add Stream"}</span>
              </button>
            </form>

            {/* Stream Sources List */}
            {streams.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-800 p-12 text-center space-y-2 bg-slate-900/30">
                <Tv className="h-9 w-9 text-slate-600 mx-auto" />
                <p className="text-sm font-bold text-white">No Stream Sources Added</p>
                <p className="text-xs text-slate-400">
                  Add a YouTube, Twitch, or Kick link above to scan VODs and detect viral moments automatically.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {streams.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300 text-[10px] font-bold uppercase">
                          {s.platform}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-pink-500/15 text-pink-300 text-[10px] font-semibold">
                          Niche: {s.niche_id}
                        </span>
                        <span className="text-[10px] text-emerald-400 font-semibold">{s.status}</span>
                      </div>
                      <p className="text-xs text-white font-mono truncate mt-1">{s.channel_url}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={scanningId === s.id}
                        onClick={() => handleScanVod(s.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-bold text-white transition disabled:opacity-50 cursor-pointer"
                      >
                        {scanningId === s.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Play className="h-3.5 w-3.5" />
                        )}
                        <span>{scanningId === s.id ? "Importing VOD..." : "Scan VOD"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteStream(s.id)}
                        className="p-2 rounded-xl text-slate-400 hover:text-red-400 hover:bg-slate-800 transition cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
