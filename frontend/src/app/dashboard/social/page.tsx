"use client";

import React, { useEffect, useState } from "react";
import DashboardLayout from "../../../components/DashboardLayout";
import api from "../../../lib/api";
import { Share2, Youtube, Instagram, CheckCircle2, AlertCircle, Plus, Trash2, Send, X, ExternalLink, Loader2, SlidersHorizontal, Save } from "lucide-react";

type IgConnectionState = "not_connected" | "connecting" | "connected" | "failed";

export default function SocialAccountsPage() {
  const [accounts, setAccounts] = useState<any[]>([]);
  const [oauthConfig, setOauthConfig] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [ruleDraft, setRuleDraft] = useState<any>({});
  const [savingRule, setSavingRule] = useState(false);

  const openRulesEditor = (acc: any) => {
    if (editingRuleId === acc.id) {
      setEditingRuleId(null);
      return;
    }
    setEditingRuleId(acc.id);
    setRuleDraft({
      posting_mode: acc.posting_mode || "manual",
      daily_limit: acc.daily_limit ?? 3,
      min_spacing_minutes: acc.min_spacing_minutes ?? 180,
      quiet_hours_start: acc.quiet_hours_start || "00:00",
      quiet_hours_end: acc.quiet_hours_end || "06:00",
      min_viral_score: acc.min_viral_score ?? 70
    });
  };

  const saveAccountRules = async (accountId: string) => {
    setSavingRule(true);
    try {
      await api.put(`/social/accounts/${accountId}/rules`, ruleDraft);
      setAccounts((prev) =>
        prev.map((a) => (a.id === accountId ? { ...a, ...ruleDraft } : a))
      );
      setEditingRuleId(null);
    } catch (err: any) {
      alert(err?.response?.data?.detail || "Failed to save posting rules");
    } finally {
      setSavingRule(false);
    }
  };

  // Instagram Unified Login OAuth states
  const [igState, setIgState] = useState<IgConnectionState>("not_connected");
  const [igStatus, setIgStatus] = useState<any>(null);
  const [igError, setIgError] = useState<string | null>(null);
  const [igSuccessBanner, setIgSuccessBanner] = useState<string | null>(null);

  // Direct Publish Modal state
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const [selectedPlatform, setSelectedPlatform] = useState<"youtube" | "instagram">("youtube");
  const [clipsList, setClipsList] = useState<any[]>([]);
  const [selectedClipId, setSelectedClipId] = useState("");
  const [publishTitle, setPublishTitle] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [publishResult, setPublishResult] = useState<any | null>(null);

  const loadAccounts = async () => {
    try {
      setLoading(true);
      const [accRes, configRes, igStatusRes, projRes] = await Promise.all([
        api.get("/social/accounts").catch(() => ({ data: [] })),
        api.get("/social/youtube/auth-url").catch(() => ({ data: null })),
        api.get("/instagram/status").catch(() => ({ data: null })),
        api.get("/projects?limit=5").catch(() => ({ data: { items: [] } }))
      ]);
      setAccounts(accRes.data || []);
      setOauthConfig(configRes.data);

      const statusData = igStatusRes.data;
      setIgStatus(statusData);
      if (statusData?.connected && statusData?.account) {
        setIgState("connected");
      } else if (statusData?.error) {
        setIgState("failed");
        setIgError(statusData.error);
      } else {
        setIgState((prev) => (prev === "failed" ? "failed" : "not_connected"));
      }

      // Load clips for direct publishing
      const projs = projRes.data.items || [];
      if (projs.length > 0) {
        const firstProjId = projs[0].id;
        api.get(`/projects/${firstProjId}`).then((res) => {
          const loadedClips = res.data.clips || [];
          setClipsList(loadedClips);
          if (loadedClips.length > 0) {
            setSelectedClipId(loadedClips[0].id);
            setPublishTitle(loadedClips[0].title || "Viral Video Clip #Shorts");
          }
        }).catch(() => {});
      }
    } catch (e) {
      console.error("Failed to load social accounts", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const connectedParam = params.get("connected");
      const igErrParam = params.get("instagram_error") || params.get("error");
      if (connectedParam === "instagram") {
        setIgSuccessBanner("Instagram Professional account connected successfully!");
      }
      if (igErrParam) {
        setIgState("failed");
        setIgError(igErrParam);
      }
      if (connectedParam || igErrParam) {
        window.history.replaceState({}, "", window.location.pathname);
      }
    }
    loadAccounts();
  }, []);

  const handleDisconnect = async (accId: string, platform?: string) => {
    if (!window.confirm("Disconnect this social account?")) return;
    try {
      if (platform === "instagram") {
        await api.post("/instagram/disconnect");
        setIgState("not_connected");
        setIgStatus((prev: any) => (prev ? { ...prev, connected: false, account: null } : null));
        setIgSuccessBanner(null);
        setIgError(null);
      } else {
        await api.delete(`/social/accounts/${accId}`);
      }
      setAccounts(accounts.filter(a => a.id !== accId));
    } catch (e) {
      alert("Failed to disconnect account.");
    }
  };

  const handleConnectYouTube = () => {
    if (oauthConfig?.auth_url) {
      window.location.href = oauthConfig.auth_url;
    } else {
      alert(oauthConfig?.message || "YouTube API OAuth is not yet configured with credentials. You can use direct publishing test mode!");
    }
  };

  const handleConnectInstagram = async () => {
    setIgError(null);
    setIgSuccessBanner(null);
    setIgState("connecting");
    try {
      const res = await api.get("/instagram/connect");
      if (res.data?.configured && res.data?.auth_url) {
        window.location.href = res.data.auth_url;
        return;
      }
      setIgState("failed");
      setIgError(
        res.data?.message ||
          "Meta Unified Login is not configured. Please set META_APP_ID, META_APP_SECRET, META_CONFIG_ID, and META_REDIRECT_URI."
      );
    } catch (err: any) {
      setIgState("failed");
      setIgError(err.response?.data?.detail || "Failed to initiate Instagram OAuth connection.");
    }
  };

  const handleDisconnectInstagram = async () => {
    if (!window.confirm("Disconnect your Instagram account?")) return;
    try {
      await api.post("/instagram/disconnect");
      setIgState("not_connected");
      setIgStatus((prev: any) => (prev ? { ...prev, connected: false, account: null } : null));
      setIgSuccessBanner(null);
      setIgError(null);
      setAccounts((prev) => prev.filter((a) => a.platform !== "instagram"));
    } catch (err: any) {
      setIgError(err.response?.data?.detail || "Failed to disconnect Instagram account.");
    }
  };

  const handleDirectPublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClipId) {
      alert("Please select a clip to publish.");
      return;
    }
    setPublishing(true);
    setPublishResult(null);
    try {
      const res = await api.post("/social/publish-direct", {
        clip_id: selectedClipId,
        platform: selectedPlatform,
        title: publishTitle
      });
      setPublishResult(res.data);
    } catch (err: any) {
      alert(err.response?.data?.detail || "Direct publishing failed.");
    } finally {
      setPublishing(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-8 max-w-4xl">
        <div className="border-b border-slate-800 pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-white sm:text-3xl tracking-tight">
              Social Media Auto-Publishing
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Publish and schedule your viral video clips directly to YouTube Shorts & Instagram Reels via official APIs.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setPublishModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 via-pink-600 to-amber-500 hover:opacity-90 px-4 py-2.5 text-xs font-bold text-white shadow-lg transition self-start sm:self-auto cursor-pointer"
          >
            <Send className="h-4 w-4" />
            <span>Publish Clip Now</span>
          </button>
        </div>

        {/* Connected Channels List */}
        <div className="space-y-4">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Share2 className="h-4 w-4 text-indigo-400" />
            <span>Active Publishing Channels</span>
          </h3>

          {loading ? (
            <div className="py-12 text-center text-slate-400 text-xs">Loading connected accounts...</div>
          ) : accounts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center space-y-3 bg-slate-900/30">
              <Share2 className="h-10 w-10 text-indigo-500 mx-auto" />
              <h4 className="text-sm font-bold text-white">No Channels Connected</h4>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                Connect your YouTube Shorts or Instagram Reels channel below to auto-publish viral clips with 1-click.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {accounts.map((acc) => {
                const isIg = acc.platform === "instagram";
                return (
                  <div
                    key={acc.id}
                    className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-4"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3.5">
                        {isIg && acc.profile_picture_url ? (
                          <img
                            src={acc.profile_picture_url}
                            alt={acc.account_name}
                            className="h-10 w-10 rounded-xl object-cover border border-pink-500/40"
                          />
                        ) : (
                          <div className={`h-10 w-10 rounded-xl flex items-center justify-center ${
                            isIg ? "bg-gradient-to-tr from-amber-500 via-pink-500 to-purple-600 text-white" : "bg-red-600/20 text-red-500"
                          }`}>
                            {isIg ? <Instagram className="h-5 w-5" /> : <Youtube className="h-6 w-6" />}
                          </div>
                        )}
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="text-sm font-bold text-white">{acc.account_name}</h4>
                            <span className="rounded-full bg-indigo-500/15 border border-indigo-500/30 px-2 py-0.5 text-[10px] font-bold uppercase text-indigo-300">
                              {acc.posting_mode || "manual"} &bull; max {acc.daily_limit ?? 3}/day &bull; {acc.min_spacing_minutes ?? 180}m gap
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                            <span className="flex items-center gap-1 text-emerald-400">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>Connected for {isIg ? "Instagram Reels" : "YouTube Shorts"}</span>
                            </span>
                            <span>&bull;</span>
                            <span className="font-mono">{acc.channel_id}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openRulesEditor(acc)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-xs font-semibold text-slate-300 hover:text-white hover:border-indigo-500/50 transition cursor-pointer"
                          title="Configure Posting Rules & Pacing"
                        >
                          <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-400" />
                          <span>Rules</span>
                        </button>
                        <button
                          onClick={() => handleDisconnect(acc.id, acc.platform)}
                          className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-slate-800 transition cursor-pointer"
                          title="Disconnect Channel"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {editingRuleId === acc.id && (
                      <div className="rounded-xl border border-slate-800 bg-slate-950/90 p-4 space-y-3">
                        <div className="text-xs font-bold text-slate-200">
                          Per-Account Posting Rules &amp; Anti-Spam Pacing
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                          <label className="space-y-1">
                            <span className="text-slate-400 block">Mode</span>
                            <select
                              value={ruleDraft.posting_mode}
                              onChange={(e) => setRuleDraft({ ...ruleDraft, posting_mode: e.target.value })}
                              className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-white"
                            >
                              <option value="manual">Manual Approval</option>
                              <option value="auto">Auto-Publish</option>
                            </select>
                          </label>
                          <label className="space-y-1">
                            <span className="text-slate-400 block">Daily Limit</span>
                            <input
                              type="number"
                              min={1}
                              max={50}
                              value={ruleDraft.daily_limit}
                              onChange={(e) => setRuleDraft({ ...ruleDraft, daily_limit: Number(e.target.value) })}
                              className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-white"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="text-slate-400 block">Min Spacing (min)</span>
                            <input
                              type="number"
                              min={5}
                              max={1440}
                              value={ruleDraft.min_spacing_minutes}
                              onChange={(e) => setRuleDraft({ ...ruleDraft, min_spacing_minutes: Number(e.target.value) })}
                              className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-white"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="text-slate-400 block">Quiet Start (UTC)</span>
                            <input
                              type="time"
                              value={ruleDraft.quiet_hours_start}
                              onChange={(e) => setRuleDraft({ ...ruleDraft, quiet_hours_start: e.target.value })}
                              className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-white"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="text-slate-400 block">Quiet End (UTC)</span>
                            <input
                              type="time"
                              value={ruleDraft.quiet_hours_end}
                              onChange={(e) => setRuleDraft({ ...ruleDraft, quiet_hours_end: e.target.value })}
                              className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-white"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="text-slate-400 block">Min Viral Score</span>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={ruleDraft.min_viral_score}
                              onChange={(e) => setRuleDraft({ ...ruleDraft, min_viral_score: Number(e.target.value) })}
                              className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-white"
                            />
                          </label>
                        </div>
                        <div className="flex justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setEditingRuleId(null)}
                            className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => saveAccountRules(acc.id)}
                            disabled={savingRule}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                          >
                            <Save className="h-3.5 w-3.5" />
                            {savingRule ? "Saving..." : "Save Rules"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Connect New Platform Card */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-6">
          <h3 className="text-base font-bold text-white">Connect Publishing Destination</h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* YouTube Platform Card */}
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-5 space-y-4 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-white font-bold text-sm">
                    <Youtube className="h-5 w-5 text-red-500" />
                    <span>YouTube Shorts</span>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-semibold border border-emerald-500/30">
                    Official API v3
                  </span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Upload directly to YouTube Shorts with custom title, tags, description, and privacy controls.
                </p>
              </div>

              <button
                type="button"
                onClick={handleConnectYouTube}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-red-600 hover:bg-red-500 py-2.5 text-xs font-bold text-white transition shadow cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Connect YouTube Channel</span>
              </button>
            </div>

            {/* Instagram Reels Card (Meta Unified Login OAuth) */}
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-5 space-y-4 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-white font-bold text-sm">
                    <Instagram className="h-5 w-5 text-pink-500" />
                    <span>Instagram Reels</span>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded font-semibold border ${
                    igState === "connected"
                      ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                      : igState === "failed"
                      ? "bg-red-500/10 text-red-400 border-red-500/30"
                      : "bg-pink-500/10 text-pink-400 border-pink-500/30"
                  }`}>
                    {igState === "connected"
                      ? "Connected"
                      : igState === "connecting"
                      ? "Connecting..."
                      : igState === "failed"
                      ? "Connection Failed"
                      : "Unified Login OAuth"}
                  </span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Publish 9:16 vertical reels directly to your Instagram Professional (Business or Creator) account.
                </p>

                {igSuccessBanner && (
                  <div className="flex items-start gap-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 p-2.5 text-[11px] text-emerald-300">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
                    <span>{igSuccessBanner}</span>
                  </div>
                )}

                {igState === "failed" && igError && (
                  <div className="flex items-start gap-2 rounded-lg bg-red-500/10 border border-red-500/30 p-2.5 text-[11px] text-red-300">
                    <AlertCircle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
                    <span>{igError}</span>
                  </div>
                )}

                {igState === "connected" && igStatus?.account && (
                  <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-2.5">
                    {igStatus.account.profile_picture_url ? (
                      <img
                        src={igStatus.account.profile_picture_url}
                        alt={igStatus.account.username}
                        className="h-9 w-9 rounded-full object-cover border border-pink-500/40"
                      />
                    ) : (
                      <div className="h-9 w-9 rounded-full bg-gradient-to-tr from-amber-500 via-pink-500 to-purple-600 flex items-center justify-center text-white">
                        <Instagram className="h-4 w-4" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-white truncate">{igStatus.account.username}</p>
                      <p className="text-[10px] text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3" />
                        <span>Connected Professional Account</span>
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {igState === "connected" ? (
                <button
                  type="button"
                  onClick={handleDisconnectInstagram}
                  className="w-full flex items-center justify-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 py-2.5 text-xs font-bold text-red-300 transition cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Disconnect Instagram</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={igState === "connecting"}
                  onClick={handleConnectInstagram}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 hover:opacity-90 py-2.5 text-xs font-bold text-white transition shadow cursor-pointer disabled:opacity-60"
                >
                  {igState === "connecting" ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Connecting to Meta...</span>
                    </>
                  ) : (
                    <>
                      <Instagram className="h-4 w-4" />
                      <span>Connect Instagram</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Direct Publish Modal */}
        {publishModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
            <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-4 shadow-2xl relative">
              <button
                onClick={() => setPublishModalOpen(false)}
                className="absolute top-4 right-4 text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>

              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Send className="h-5 w-5 text-indigo-400" />
                <span>Direct 1-Click Auto-Publishing</span>
              </h3>
              <p className="text-xs text-slate-400">
                Publish any viral clip directly to YouTube Shorts or Instagram Reels immediately.
              </p>

              {publishResult ? (
                <div className="p-4 rounded-xl border border-emerald-500/40 bg-emerald-950/40 space-y-3">
                  <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
                    <CheckCircle2 className="h-5 w-5" />
                    <span>{publishResult.message}</span>
                  </div>
                  <p className="text-xs text-slate-300">
                    Published to: <span className="font-semibold text-white">{publishResult.account}</span>
                  </p>
                  <a
                    href={publishResult.published_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-400 hover:text-indigo-300"
                  >
                    <span>View Published Video</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setPublishResult(null);
                      setPublishModalOpen(false);
                    }}
                    className="w-full mt-2 py-2 rounded-lg bg-slate-800 text-xs font-semibold text-white hover:bg-slate-700"
                  >
                    Close
                  </button>
                </div>
              ) : (
                <form onSubmit={handleDirectPublish} className="space-y-4 pt-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">Destination Platform</label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setSelectedPlatform("youtube")}
                        className={`p-3 rounded-xl border text-left transition flex items-center gap-2 ${
                          selectedPlatform === "youtube"
                            ? "border-red-500 bg-red-600/10 text-white font-bold"
                            : "border-slate-800 bg-slate-950 text-slate-400 hover:text-white"
                        }`}
                      >
                        <Youtube className="h-5 w-5 text-red-500" />
                        <span className="text-xs">YouTube Shorts</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedPlatform("instagram")}
                        className={`p-3 rounded-xl border text-left transition flex items-center gap-2 ${
                          selectedPlatform === "instagram"
                            ? "border-pink-500 bg-pink-600/10 text-white font-bold"
                            : "border-slate-800 bg-slate-950 text-slate-400 hover:text-white"
                        }`}
                      >
                        <Instagram className="h-5 w-5 text-pink-500" />
                        <span className="text-xs">Instagram Reels</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">Select Video Clip</label>
                    {clipsList.length > 0 ? (
                      <select
                        value={selectedClipId}
                        onChange={(e) => {
                          setSelectedClipId(e.target.value);
                          const c = clipsList.find(x => x.id === e.target.value);
                          if (c?.title) setPublishTitle(c.title);
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:border-indigo-500"
                      >
                        {clipsList.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.title} ({c.duration_seconds || c.duration || 60}s)
                          </option>
                        ))}
                      </select>
                    ) : (
                      <p className="text-xs text-amber-400 bg-amber-500/10 p-2.5 rounded-lg border border-amber-500/20">
                        No clips detected yet. Upload a video and detect viral clips first!
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">Post Title / Caption</label>
                    <input
                      type="text"
                      value={publishTitle}
                      onChange={(e) => setPublishTitle(e.target.value)}
                      required
                      placeholder="Viral Hook #Shorts #Reels"
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:border-indigo-500"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={publishing || !selectedClipId}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-pink-600 font-bold text-white text-xs hover:opacity-90 transition disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
                  >
                    {publishing ? (
                      <>
                        <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                        <span>Publishing Video...</span>
                      </>
                    ) : (
                      <>
                        <Send className="h-3.5 w-3.5" />
                        <span>Publish to {selectedPlatform === "youtube" ? "YouTube Shorts" : "Instagram Reels"}</span>
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
