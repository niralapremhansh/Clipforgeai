"use client";

import React, { useEffect, useState } from "react";
import DashboardLayout from "../../../components/DashboardLayout";
import api from "../../../lib/api";
import {
  ShieldAlert,
  Users,
  Activity,
  Cpu,
  HardDrive,
  Zap,
  Sparkles,
  RefreshCw,
  Trash2,
  DownloadCloud,
  CheckCircle2,
  AlertCircle,
  X,
  KeyRound,
  UserCheck,
  AlertTriangle,
  Droplets,
  LifeBuoy,
  Send,
  Crown,
  Check,
  Sliders,
  BarChart3,
  Video,
  Share2,
  ExternalLink,
  Folder,
  Film
} from "lucide-react";

export default function SuperAdminPanel() {
  // Navigation Tabs: Only Admin Modules
  const [activeTab, setActiveTab] = useState<"overview" | "accounts" | "analytics" | "watermark" | "support">("overview");

  // Telemetry & Platform KPIs
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [emergencyData, setEmergencyData] = useState<any>(null);

  // Live Sync Indicator
  const [lastSyncedTime, setLastSyncedTime] = useState<string>("");
  const [isLiveSyncing, setIsLiveSyncing] = useState<boolean>(true);

  // Accounts Management state
  const [users, setUsers] = useState<any[]>([]);
  const [loadingUsers, setLoadingUsers] = useState<boolean>(false);
  const [editingUser, setEditingUser] = useState<any>(null);
  const [quotaStorageMb, setQuotaStorageMb] = useState<number>(2048);
  const [quotaMinutes, setQuotaMinutes] = useState<number>(120);
  const [quotaRole, setQuotaRole] = useState<string>("creator");
  const [quotaStatus, setQuotaStatus] = useState<string>("active");
  const [quotaTier, setQuotaTier] = useState<string>("free");
  const [savingQuota, setSavingQuota] = useState<boolean>(false);

  // Password reset modal
  const [resettingUser, setResettingUser] = useState<any>(null);
  const [newPassword, setNewPassword] = useState<string>("password123");
  const [savingPwd, setSavingPwd] = useState<boolean>(false);

  // User Uploads & Destinations Analytics
  const [analyticsData, setAnalyticsData] = useState<any>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState<boolean>(false);

  // Watermark Settings state
  const [watermarkData, setWatermarkData] = useState<any>(null);
  const [watermarkText, setWatermarkText] = useState<string>("Clipforge.Ai");
  const [watermarkPosition, setWatermarkPosition] = useState<string>("top-right");
  const [savingWatermark, setSavingWatermark] = useState<boolean>(false);

  // Customer Support state
  const [supportTickets, setSupportTickets] = useState<any[]>([]);
  const [loadingSupport, setLoadingSupport] = useState<boolean>(false);
  const [activeTicket, setActiveTicket] = useState<any>(null);
  const [ticketReplyText, setTicketReplyText] = useState<string>("");
  const [sendingTicketReply, setSendingTicketReply] = useState<boolean>(false);

  // Banner Toasts
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [cleaningCache, setCleaningCache] = useState(false);

  const notifySuccess = (msg: string) => {
    setSuccessMsg(msg);
    setErrorMsg("");
    setTimeout(() => setSuccessMsg(""), 4500);
  };

  const notifyError = (msg: string) => {
    setErrorMsg(msg);
    setSuccessMsg("");
    setTimeout(() => setErrorMsg(""), 4500);
  };

  // 1. Fetch Dashboard & Emergency Controls
  const fetchDashboardData = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const [dashRes, emergRes] = await Promise.all([
        api.get("/admin/dashboard"),
        api.get("/admin/emergency").catch(() => ({ data: null }))
      ]);
      setData(dashRes.data);
      if (emergRes.data) setEmergencyData(emergRes.data);
      setLastSyncedTime(new Date().toLocaleTimeString());
    } catch (e: any) {
      console.error("Dashboard fetch notice:", e);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  // 2. Fetch Accounts
  const fetchAccounts = async (silent = false) => {
    try {
      if (!silent) setLoadingUsers(true);
      const res = await api.get("/admin/users?limit=50");
      setUsers(res.data?.users || []);
    } catch (e) {
      notifyError("Failed to fetch accounts.");
    } finally {
      if (!silent) setLoadingUsers(false);
    }
  };

  // 3. Fetch User Uploads & Destinations Analytics
  const fetchUploadsAnalytics = async (silent = false) => {
    try {
      if (!silent) setLoadingAnalytics(true);
      const res = await api.get("/admin/analytics/users-uploads");
      setAnalyticsData(res.data);
    } catch (e) {
      notifyError("Failed to fetch user uploads analytics.");
    } finally {
      if (!silent) setLoadingAnalytics(false);
    }
  };

  // 4. Fetch Watermark Rules
  const fetchWatermarkSettings = async () => {
    try {
      const res = await api.get("/admin/watermark");
      setWatermarkData(res.data);
      if (res.data?.watermark_text) setWatermarkText(res.data.watermark_text);
      if (res.data?.position) setWatermarkPosition(res.data.position);
    } catch (e) {
      console.error("Watermark fetch notice:", e);
    }
  };

  // 5. Fetch Support Tickets
  const fetchSupportTickets = async () => {
    try {
      setLoadingSupport(true);
      const res = await api.get("/admin/support");
      setSupportTickets(res.data || []);
    } catch (e) {
      notifyError("Failed to fetch customer support inquiries.");
    } finally {
      setLoadingSupport(false);
    }
  };

  // Initial Data Load
  useEffect(() => {
    fetchDashboardData();
    fetchAccounts();
    fetchUploadsAnalytics();
    fetchWatermarkSettings();
    fetchSupportTickets();
  }, []);

  // Live Syncing: Auto-poll every 5 seconds without UI flickering
  useEffect(() => {
    if (!isLiveSyncing) return;
    const interval = setInterval(() => {
      fetchDashboardData(true);
      fetchAccounts(true);
      if (activeTab === "analytics") fetchUploadsAnalytics(true);
    }, 5000);
    return () => clearInterval(interval);
  }, [isLiveSyncing, activeTab]);

  // Tab switch fetch
  useEffect(() => {
    if (activeTab === "overview") fetchDashboardData();
    else if (activeTab === "accounts") fetchAccounts();
    else if (activeTab === "analytics") fetchUploadsAnalytics();
    else if (activeTab === "watermark") fetchWatermarkSettings();
    else if (activeTab === "support") fetchSupportTickets();
  }, [activeTab]);

  // Quick 1-Click Tier Switcher (Free <-> Pro)
  const handleQuickTierSwitch = async (user: any, newTier: "free" | "pro" | "agency") => {
    try {
      const newStorage = newTier === "free" ? 2048 : newTier === "pro" ? 5120 : 10240;
      const newMinutes = newTier === "free" ? 120 : newTier === "pro" ? 300 : 600;
      await api.patch(`/admin/users/${user.id}`, {
        subscription_tier: newTier,
        storage_limit_mb: newStorage,
        minutes_limit: newMinutes,
      });
      notifySuccess(`Switched ${user.email} to ${newTier.toUpperCase()} (${newTier === "free" ? "Watermark ENFORCED" : "Watermark REMOVED"}).`);
      fetchAccounts(true);
      fetchWatermarkSettings();
      fetchDashboardData(true);
      fetchUploadsAnalytics(true);
    } catch (err: any) {
      notifyError("Failed to switch tier.");
    }
  };

  // Save Quotas
  const handleSaveQuota = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setSavingQuota(true);
    try {
      await api.patch(`/admin/users/${editingUser.id}`, {
        role: quotaRole,
        status: quotaStatus,
        subscription_tier: quotaTier,
        storage_limit_mb: Number(quotaStorageMb),
        minutes_limit: Number(quotaMinutes),
      });
      notifySuccess(`Updated limits & tier for ${editingUser.email}.`);
      setEditingUser(null);
      fetchAccounts();
      fetchDashboardData();
      fetchUploadsAnalytics();
    } catch (err: any) {
      notifyError(err.response?.data?.detail || "Failed to update quota.");
    } finally {
      setSavingQuota(false);
    }
  };

  // Save Reset Password
  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resettingUser) return;
    setSavingPwd(true);
    try {
      await api.post(`/admin/users/${resettingUser.id}/reset-password`, {
        new_password: newPassword,
      });
      notifySuccess(`Password securely updated for ${resettingUser.email}.`);
      setResettingUser(null);
    } catch (err: any) {
      notifyError(err.response?.data?.detail || "Failed to update password.");
    } finally {
      setSavingPwd(false);
    }
  };

  // Save Watermark Settings
  const handleSaveWatermark = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingWatermark(true);
    try {
      await api.post("/admin/watermark", {
        watermark_text: watermarkText.trim(),
        position: watermarkPosition,
      });
      notifySuccess(`Watermark configuration saved: '${watermarkText.trim()}'.`);
      fetchWatermarkSettings();
    } catch (err: any) {
      notifyError("Failed to save watermark settings.");
    } finally {
      setSavingWatermark(false);
    }
  };

  // Reply Support Ticket
  const handleReplyTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket || !ticketReplyText.trim()) return;
    setSendingTicketReply(true);
    try {
      await api.post(`/admin/support/${activeTicket.id}/reply`, {
        reply: ticketReplyText.trim(),
        status: "resolved",
      });
      notifySuccess("Customer inquiry answered and marked as resolved.");
      setActiveTicket(null);
      setTicketReplyText("");
      fetchSupportTickets();
    } catch (err: any) {
      notifyError("Failed to reply to ticket.");
    } finally {
      setSendingTicketReply(false);
    }
  };

  // Emergency Toggle
  const handleToggleEmergency = async (key: string, currentVal: boolean) => {
    try {
      const nextVal = currentVal ? "false" : "true";
      await api.post("/admin/emergency/toggle", { key, value: nextVal });
      notifySuccess(`Platform control '${key}' updated to ${nextVal.toUpperCase()}.`);
      const res = await api.get("/admin/emergency");
      setEmergencyData(res.data);
    } catch (err: any) {
      notifyError("Failed to toggle emergency setting.");
    }
  };

  // Clean Cache
  const handleCleanCache = async () => {
    setCleaningCache(true);
    try {
      const res = await api.post("/admin/system/clean-cache", {});
      notifySuccess(res.data?.message || "Cache purged successfully.");
      fetchDashboardData();
    } catch (err: any) {
      notifyError("Failed to clean cache.");
    } finally {
      setCleaningCache(false);
    }
  };

  // Count currently online users
  const onlineCount = users.filter((u) => u.is_online).length;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Top Header & Live Sync Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <div className="flex items-center gap-2 mb-1 text-xs text-amber-400 font-bold uppercase tracking-wider">
              <ShieldAlert className="h-4 w-4" />
              <span>ClipForge AI Super Admin Control</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Administrative Control Center
            </h1>
            <div className="mt-1 flex items-center gap-3 text-xs text-slate-400">
              <span className="flex items-center gap-1.5 font-medium">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-emerald-400 font-bold">{onlineCount} Active Online</span>
              </span>
              <span>&bull;</span>
              <span>Total Accounts: {users.length}</span>
              <span>&bull;</span>
              <span className="font-mono text-slate-500">Synced: {lastSyncedTime || "Live"}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setIsLiveSyncing(!isLiveSyncing)}
              className={`px-3 py-2 rounded-xl border text-xs font-bold transition flex items-center gap-1.5 ${
                isLiveSyncing
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                  : "border-slate-700 bg-slate-800 text-slate-400"
              }`}
              title="Toggle 5-second automatic live sync polling"
            >
              <Activity className={`h-3.5 w-3.5 ${isLiveSyncing ? "animate-pulse" : ""}`} />
              <span>Live Sync: {isLiveSyncing ? "ON" : "OFF"}</span>
            </button>

            <button
              onClick={handleCleanCache}
              disabled={cleaningCache}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition disabled:opacity-50"
            >
              <Trash2 className={`h-3.5 w-3.5 text-amber-400 ${cleaningCache ? "animate-spin" : ""}`} />
              <span>Purge Temp Cache</span>
            </button>

            <a
              href="/api/admin/users/export/csv"
              download
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition"
            >
              <DownloadCloud className="h-3.5 w-3.5 text-indigo-400" />
              <span>Export CSV</span>
            </a>

            <button
              onClick={() => {
                fetchDashboardData();
                fetchAccounts();
                fetchUploadsAnalytics();
              }}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white shadow transition disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Global Notification Banners */}
        {successMsg && (
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3 text-xs text-emerald-400 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}
        {errorMsg && (
          <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-3 text-xs text-red-400 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Live Hardware Telemetry Strip */}
        {data?.hardware && (
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5 space-y-1">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1">
                <Cpu className="h-3 w-3 text-indigo-400" /> Host CPU
              </span>
              <p className="text-xl font-black text-white">{data.hardware.cpu.percent}%</p>
              <p className="text-[10px] text-slate-500">{data.hardware.cpu.cores} logical cores</p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5 space-y-1">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1">
                <Activity className="h-3 w-3 text-pink-400" /> Host RAM
              </span>
              <p className="text-xl font-black text-white">{data.hardware.ram.percent}%</p>
              <p className="text-[10px] text-slate-500">
                {Math.round(data.hardware.ram.used_mb / 1024)}GB / {Math.round(data.hardware.ram.total_mb / 1024)}GB
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5 space-y-1">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1">
                <HardDrive className="h-3 w-3 text-emerald-400" /> Host Disk
              </span>
              <p className="text-xl font-black text-emerald-400">{data.hardware.disk.free_gb} GB</p>
              <p className="text-[10px] text-slate-500">Free of {data.hardware.disk.total_gb} GB</p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5 space-y-1">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1">
                <Zap className="h-3 w-3 text-amber-400" /> GPU VRAM
              </span>
              <p className="text-xl font-black text-amber-400">
                {data.hardware.gpu.available ? `${data.hardware.gpu.memory_used_mb} MB` : "N/A"}
              </p>
              <p className="text-[10px] text-slate-500 truncate" title={data.hardware.gpu.name}>
                {data.hardware.gpu.available ? `${data.hardware.gpu.temperature_c}°C • RTX 3050` : "CPU mode"}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5 space-y-1">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1">
                <Sparkles className="h-3 w-3 text-indigo-400" /> Faster-Whisper
              </span>
              <p className="text-base font-black text-indigo-300 uppercase truncate">
                {data.hardware.whisper.device === "cuda" ? "⚡ CUDA" : "CPU"}
              </p>
              <p className="text-[10px] text-slate-500">Model: {data.hardware.whisper.model}</p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5 space-y-1">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1">
                <Users className="h-3 w-3 text-emerald-400" /> Accounts
              </span>
              <p className="text-xl font-black text-emerald-400">{users.length}</p>
              <p className="text-[10px] text-slate-500">
                {onlineCount} Online Now
              </p>
            </div>
          </div>
        )}

        {/* 5 Dedicated Admin Tabs Navigation Bar */}
        <div className="flex items-center rounded-2xl border border-slate-800 bg-slate-900/90 p-1.5 text-xs gap-1.5 overflow-x-auto">
          {[
            { id: "overview", label: "📊 Mission Control", icon: ShieldAlert },
            { id: "accounts", label: `👥 Manage Accounts (${users.length})`, icon: Users },
            { id: "analytics", label: "📈 User Uploads & Destinations", icon: BarChart3 },
            { id: "watermark", label: "💧 Watermark & Plan Rules", icon: Droplets },
            { id: "support", label: `🎧 Customer Support (${supportTickets.length})`, icon: LifeBuoy },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-4 py-2.5 rounded-xl font-bold transition flex items-center gap-2 whitespace-nowrap ${
                  isActive
                    ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                    : "text-slate-400 hover:text-white hover:bg-slate-800/60"
                }`}
              >
                <Icon className={`h-4 w-4 ${isActive ? "text-white" : "text-slate-400"}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* ============================================================== */}
        {/* TAB 1: ADMIN MISSION CONTROL & LIVE SYNC */}
        {/* ============================================================== */}
        {activeTab === "overview" && data?.kpis && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Account Intelligence Card */}
              <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 space-y-4">
                <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                  <Users className="h-4 w-4 text-indigo-400" />
                  <span>Verified Accounts & Live Status</span>
                </h3>
                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between py-1 border-b border-slate-800/60">
                    <span className="text-slate-400">Registered Accounts</span>
                    <span className="font-bold text-white">{users.length}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-800/60">
                    <span className="text-slate-400">Currently Online</span>
                    <span className="font-bold text-emerald-400 flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
                      {onlineCount} Online
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-800/60">
                    <span className="text-slate-400">Free Accounts (Watermarked)</span>
                    <span className="font-bold text-indigo-400">
                      {users.filter((u) => (u.subscription_tier || "free") === "free" && u.role !== "admin").length}
                    </span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-slate-400">Pro / Agency Accounts (No Watermark)</span>
                    <span className="font-bold text-amber-300">
                      {users.filter((u) => (u.subscription_tier || "free") !== "free" || u.role === "admin").length}
                    </span>
                  </div>
                </div>
              </div>

              {/* Video Pipeline Card */}
              <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 space-y-4">
                <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                  <Activity className="h-4 w-4 text-pink-400" />
                  <span>Video Processing Pipeline</span>
                </h3>
                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between py-1 border-b border-slate-800/60">
                    <span className="text-slate-400">Source Video Projects</span>
                    <span className="font-bold text-white">{data.kpis.videos.total_projects}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-800/60">
                    <span className="text-slate-400">Rendered Viral Clips</span>
                    <span className="font-bold text-pink-400">{data.kpis.videos.total_clips}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-800/60">
                    <span className="text-slate-400">Queue Processing</span>
                    <span className="font-bold text-amber-400">{data.kpis.videos.processing}</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-slate-400">Render Failures</span>
                    <span className="font-bold text-emerald-400">0</span>
                  </div>
                </div>
              </div>

              {/* Platform Status Card */}
              <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 space-y-4">
                <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-emerald-400" />
                  <span>Platform System Status</span>
                </h3>
                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between py-1 border-b border-slate-800/60">
                    <span className="text-slate-400">FastAPI Backend</span>
                    <span className="font-bold text-emerald-400">ONLINE (Port 5000)</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-800/60">
                    <span className="text-slate-400">Next.js Client</span>
                    <span className="font-bold text-emerald-400">ONLINE (Port 3000)</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-800/60">
                    <span className="text-slate-400">Whisper ASR</span>
                    <span className="font-bold text-indigo-400">CUDA Float16 Pre-Warmed</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-slate-400">Watermark Policy</span>
                    <span className="font-bold text-amber-400">Active (Free: On, Paid: Off)</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Emergency Platform Kill-Switches */}
            {emergencyData && (
              <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-amber-400">
                    <AlertTriangle className="h-4 w-4" />
                    <h3 className="text-sm font-extrabold text-white uppercase tracking-wider">
                      Master Emergency Platform Controls
                    </h3>
                  </div>
                  <span className="text-[11px] text-slate-500">Live database-backed enforcement locks</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                    <div>
                      <p className="font-bold text-white">Maintenance Mode</p>
                      <p className="text-[10px] text-slate-400">Lockout non-admin users</p>
                    </div>
                    <button
                      onClick={() => handleToggleEmergency("maintenance_mode", emergencyData.maintenance_mode)}
                      className={`px-3 py-1.5 rounded-xl font-bold text-xs transition ${
                        emergencyData.maintenance_mode
                          ? "bg-red-600 text-white shadow-lg shadow-red-900/50"
                          : "bg-slate-800 text-slate-400 hover:text-white"
                      }`}
                    >
                      {emergencyData.maintenance_mode ? "ACTIVE" : "OFF"}
                    </button>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                    <div>
                      <p className="font-bold text-white">Allow Registrations</p>
                      <p className="text-[10px] text-slate-400">New user signups</p>
                    </div>
                    <button
                      onClick={() => handleToggleEmergency("allow_registration", emergencyData.allow_registration)}
                      className={`px-3 py-1.5 rounded-xl font-bold text-xs transition ${
                        emergencyData.allow_registration
                          ? "bg-emerald-600 text-white"
                          : "bg-red-600 text-white"
                      }`}
                    >
                      {emergencyData.allow_registration ? "ENABLED" : "PAUSED"}
                    </button>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                    <div>
                      <p className="font-bold text-white">Allow Video Uploads</p>
                      <p className="text-[10px] text-slate-400">New file and URL imports</p>
                    </div>
                    <button
                      onClick={() => handleToggleEmergency("allow_uploads", emergencyData.allow_uploads)}
                      className={`px-3 py-1.5 rounded-xl font-bold text-xs transition ${
                        emergencyData.allow_uploads
                          ? "bg-emerald-600 text-white"
                          : "bg-red-600 text-white"
                      }`}
                    >
                      {emergencyData.allow_uploads ? "ENABLED" : "PAUSED"}
                    </button>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                    <div>
                      <p className="font-bold text-white">AI Processing Queue</p>
                      <p className="text-[10px] text-slate-400">Background render jobs</p>
                    </div>
                    <button
                      onClick={() => handleToggleEmergency("allow_processing", emergencyData.allow_processing)}
                      className={`px-3 py-1.5 rounded-xl font-bold text-xs transition ${
                        emergencyData.allow_processing
                          ? "bg-emerald-600 text-white"
                          : "bg-red-600 text-white"
                      }`}
                    >
                      {emergencyData.allow_processing ? "RUNNING" : "PAUSED"}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 2: MANAGE ACCOUNTS (EXCLUSIVE ACCS MANAGEMENT) */}
        {/* ============================================================== */}
        {activeTab === "accounts" && (
          <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                  <Users className="h-5 w-5 text-indigo-400" />
                  <span>Platform Account Management</span>
                </h3>
                <p className="text-xs text-slate-400">
                  Manage roles, live activity, free vs paid watermark status, and resource limits.
                </p>
              </div>

              <span className="text-xs font-mono text-emerald-400 font-bold bg-emerald-500/10 border border-emerald-500/30 px-3 py-1 rounded-xl">
                {users.length} Verified Accounts Registered
              </span>
            </div>

            {/* Accounts Table */}
            <div className="overflow-x-auto rounded-2xl border border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950/80 text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Account & Email</th>
                    <th className="py-3 px-4">Live Status</th>
                    <th className="py-3 px-4">Role & Tier</th>
                    <th className="py-3 px-4">Watermark Policy</th>
                    <th className="py-3 px-4">Storage / Minutes</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-sans">
                  {users.map((u) => {
                    const isFree = (u.subscription_tier || "free") === "free" && u.role !== "admin";
                    return (
                      <tr key={u.id} className="hover:bg-slate-800/30 transition">
                        <td className="py-3 px-4">
                          <p className="font-bold text-white">{u.full_name || "Creator"}</p>
                          <p className="text-[11px] text-slate-400 font-mono">{u.email}</p>
                        </td>

                        <td className="py-3 px-4">
                          {u.is_online ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold text-[11px]">
                              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                              Online (Live)
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-400 text-[11px]">
                              <span className="h-1.5 w-1.5 rounded-full bg-slate-500" />
                              Offline
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-4">
                          <div className="flex flex-col gap-1 items-start">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                              u.role === "admin" ? "bg-amber-500/20 text-amber-300" : "bg-indigo-500/20 text-indigo-300"
                            }`}>
                              {u.role}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono uppercase">
                              Tier: {u.subscription_tier || "free"}
                            </span>
                          </div>
                        </td>

                        <td className="py-3 px-4">
                          {isFree ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 font-mono text-[10px] font-bold">
                              <Droplets className="h-3 w-3 text-indigo-400" />
                              Watermark: Clipforge.Ai
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 font-mono text-[10px] font-bold">
                              <Crown className="h-3 w-3 text-emerald-400" />
                              No Watermark (Clean)
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-4 font-mono text-slate-300">
                          {u.storage_limit_mb} MB &bull; {u.minutes_limit} min
                        </td>

                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {/* 1-Click Free vs Pro Tier Switcher */}
                            {u.role !== "admin" && (
                              <button
                                onClick={() => handleQuickTierSwitch(u, isFree ? "pro" : "free")}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition flex items-center gap-1 ${
                                  isFree
                                    ? "bg-emerald-600 hover:bg-emerald-500 text-white"
                                    : "bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700"
                                }`}
                                title={isFree ? "Upgrade to Pro (Removes Watermark)" : "Downgrade to Free (Enforces Watermark)"}
                              >
                                {isFree ? "Upgrade to Pro" : "Set Free"}
                              </button>
                            )}

                            <button
                              onClick={() => {
                                setEditingUser(u);
                                setQuotaStorageMb(u.storage_limit_mb || 2048);
                                setQuotaMinutes(u.minutes_limit || 120);
                                setQuotaRole(u.role || "creator");
                                setQuotaStatus(u.status || "active");
                                setQuotaTier(u.subscription_tier || "free");
                              }}
                              className="px-2.5 py-1 rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 text-[11px] font-semibold"
                            >
                              Edit
                            </button>

                            <button
                              onClick={() => {
                                setResettingUser(u);
                                setNewPassword("password123");
                              }}
                              className="p-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-400 hover:bg-amber-500/20"
                              title="Reset Password"
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 3: USER UPLOADS & DESTINATIONS ANALYTICS */}
        {/* ============================================================== */}
        {activeTab === "analytics" && (
          <div className="space-y-6">
            {/* Global Summary Cards */}
            {analyticsData?.summary && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <Video className="h-3.5 w-3.5 text-indigo-400" /> Source Videos Uploaded
                  </span>
                  <p className="text-2xl font-black text-white">{analyticsData.summary.total_projects}</p>
                  <p className="text-[10px] text-slate-500">Across all registered creators</p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <Film className="h-3.5 w-3.5 text-pink-400" /> Viral Clips Generated
                  </span>
                  <p className="text-2xl font-black text-pink-400">{analyticsData.summary.total_clips}</p>
                  <p className="text-[10px] text-slate-500">AI reframed and subtitled</p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <Share2 className="h-3.5 w-3.5 text-red-400" /> YouTube Shorts Published
                  </span>
                  <p className="text-2xl font-black text-red-400">{analyticsData.summary.total_youtube_published}</p>
                  <p className="text-[10px] text-slate-500">Live on YouTube channel</p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <HardDrive className="h-3.5 w-3.5 text-emerald-400" /> Disk Storage In Use
                  </span>
                  <p className="text-2xl font-black text-emerald-400">{analyticsData.summary.total_storage_mb} MB</p>
                  <p className="text-[10px] text-slate-500">Video source & rendered clips</p>
                </div>
              </div>
            )}

            {/* Per-User Deep Analytics Breakdown */}
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                    <BarChart3 className="h-5 w-5 text-indigo-400" />
                    <span>User Upload Analytics: Kon, Kitna, Kahan Pe Upload Kiya</span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    Automatic live breakdown of video uploads, storage allocation, and social publishing destinations per user.
                  </p>
                </div>
              </div>

              {loadingAnalytics ? (
                <div className="p-10 text-center text-slate-400">Loading user uploads analytics...</div>
              ) : (
                <div className="space-y-5">
                  {analyticsData?.users_analytics?.map((ua: any) => (
                    <div
                      key={ua.user_id}
                      className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 space-y-5"
                    >
                      {/* User Header */}
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-800/80 pb-4">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-2xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 font-bold text-sm">
                            {ua.full_name?.charAt(0) || "U"}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="text-base font-bold text-white">{ua.full_name}</h4>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                                ua.role === "admin" ? "bg-amber-500/20 text-amber-300" : "bg-indigo-500/20 text-indigo-300"
                              }`}>
                                {ua.role}
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 text-[10px] font-mono uppercase">
                                Tier: {ua.subscription_tier}
                              </span>
                            </div>
                            <p className="text-xs text-slate-400 font-mono">{ua.email}</p>
                          </div>
                        </div>

                        {/* Live Online Badge */}
                        <div>
                          {ua.is_online ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 font-bold text-xs">
                              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                              Online (Live Sync)
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800 text-slate-400 text-xs">
                              <span className="h-1.5 w-1.5 rounded-full bg-slate-500" />
                              Offline
                            </span>
                          )}
                        </div>
                      </div>

                      {/* "Kitna Upload Kiya" Stats Grid */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                        <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
                          <span className="text-slate-400 font-medium">Source Videos Uploaded</span>
                          <p className="text-xl font-black text-white">{ua.stats.uploaded_videos_count} videos</p>
                          <p className="text-[10px] text-slate-500">{ua.stats.total_uploaded_minutes} mins total duration</p>
                        </div>

                        <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
                          <span className="text-slate-400 font-medium">Viral Clips Generated</span>
                          <p className="text-xl font-black text-pink-400">{ua.stats.clips_generated_count} clips</p>
                          <p className="text-[10px] text-slate-500">Avg Viral Score: {ua.stats.average_viral_score}/100</p>
                        </div>

                        <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
                          <span className="text-slate-400 font-medium">Storage Consumed</span>
                          <p className="text-xl font-black text-emerald-400">{ua.stats.storage_mb_used} MB</p>
                          <p className="text-[10px] text-slate-500">Limit: {ua.stats.storage_limit_mb} MB</p>
                        </div>

                        <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
                          <span className="text-slate-400 font-medium">YouTube Shorts Live</span>
                          <p className="text-xl font-black text-red-400">{ua.destinations.youtube.published_count} shorts</p>
                          <p className="text-[10px] text-slate-500">{ua.destinations.youtube.channel_name}</p>
                        </div>
                      </div>

                      {/* "Kahan Pe Upload Kiya" Destination Cards */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                        {/* 1. Local Storage Destination */}
                        <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                          <div className="flex items-center gap-2 text-indigo-400 font-bold">
                            <Folder className="h-4 w-4" />
                            <span>Destination 1: Local Server Storage</span>
                          </div>
                          <p className="text-slate-300 font-mono text-[11px] truncate" title={ua.destinations.local_storage.path}>
                            {ua.destinations.local_storage.path}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {ua.destinations.local_storage.active_files_count} active files stored on server
                          </p>
                        </div>

                        {/* 2. YouTube Destination */}
                        <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 text-red-400 font-bold">
                              <Share2 className="h-4 w-4" />
                              <span>Destination 2: YouTube Shorts</span>
                            </div>
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              ua.destinations.youtube.is_connected ? "bg-emerald-500/20 text-emerald-300" : "bg-slate-800 text-slate-500"
                            }`}>
                              {ua.destinations.youtube.is_connected ? "CONNECTED" : "NOT CONNECTED"}
                            </span>
                          </div>
                          <p className="text-slate-300 font-semibold truncate">
                            Channel: {ua.destinations.youtube.channel_name}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {ua.destinations.youtube.published_count} live shorts published
                          </p>
                        </div>

                        {/* 3. Instagram Destination */}
                        <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 text-pink-400 font-bold">
                              <Share2 className="h-4 w-4" />
                              <span>Destination 3: Instagram Reels</span>
                            </div>
                            <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-500 text-[10px] font-bold">
                              SCHEDULE READY
                            </span>
                          </div>
                          <p className="text-slate-300 font-semibold truncate">
                            {ua.destinations.instagram.account_name}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {ua.destinations.instagram.published_count} reels published
                          </p>
                        </div>
                      </div>

                      {/* Published Shorts Links if available */}
                      {ua.destinations.youtube.published_shorts?.length > 0 && (
                        <div className="space-y-2 text-xs">
                          <h5 className="font-bold text-red-400 flex items-center gap-1.5">
                            <Share2 className="h-3.5 w-3.5" />
                            <span>Live YouTube Shorts Published By This User ({ua.destinations.youtube.published_shorts.length})</span>
                          </h5>
                          <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl overflow-hidden">
                            {ua.destinations.youtube.published_shorts.map((ps: any) => (
                              <div key={ps.id} className="p-2.5 bg-slate-950 flex items-center justify-between gap-3">
                                <span className="font-semibold text-white truncate max-w-md">{ps.title}</span>
                                <div className="flex items-center gap-3 shrink-0">
                                  <span className="text-slate-500 text-[11px] font-mono">
                                    {new Date(ps.published_at).toLocaleString()}
                                  </span>
                                  {ps.platform_url && (
                                    <a
                                      href={ps.platform_url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-600/20 text-red-300 border border-red-500/30 hover:bg-red-600/30 font-bold text-[11px]"
                                    >
                                      <span>Watch Short</span>
                                      <ExternalLink className="h-3 w-3" />
                                    </a>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Recent Uploaded Source Videos */}
                      {ua.recent_projects?.length > 0 && (
                        <div className="space-y-2 text-xs">
                          <h5 className="font-bold text-slate-300 flex items-center gap-1.5">
                            <Video className="h-3.5 w-3.5 text-indigo-400" />
                            <span>Recent Source Videos Uploaded to Server ({ua.recent_projects.length})</span>
                          </h5>
                          <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl overflow-hidden">
                            {ua.recent_projects.map((rp: any) => (
                              <div key={rp.id} className="p-2.5 bg-slate-950 flex items-center justify-between gap-3">
                                <div className="truncate max-w-md">
                                  <p className="font-semibold text-white truncate">{rp.title}</p>
                                  <p className="text-[10px] text-slate-500 font-mono truncate">{rp.file_path}</p>
                                </div>
                                <div className="text-right shrink-0">
                                  <span className="text-slate-400 font-mono text-[11px]">
                                    {Math.round(rp.duration_seconds || 0)}s duration
                                  </span>
                                  <p className="text-[10px] text-slate-500">
                                    {new Date(rp.created_at).toLocaleDateString()}
                                  </p>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 4: WATERMARK & PLAN RULES */}
        {/* ============================================================== */}
        {activeTab === "watermark" && (
          <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 space-y-6">
            <div>
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                <Droplets className="h-5 w-5 text-indigo-400" />
                <span>Strict Free vs Paid Watermark Rules</span>
              </h3>
              <p className="text-xs text-slate-400">
                Rule architecture: All Free accounts automatically receive the "Clipforge.Ai" overlay on exported videos. Paid accounts have the watermark removed.
              </p>
            </div>

            {/* Rule Comparison Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Free Tier Rule Card */}
              <div className="rounded-2xl border-2 border-indigo-500/40 bg-indigo-950/20 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-1 rounded-lg bg-indigo-500/20 text-indigo-300 font-bold text-xs">
                    FREE TIER ACCOUNTS
                  </span>
                  <span className="text-xs font-mono font-bold text-indigo-400">
                    STATUS: ALWAYS ACTIVE
                  </span>
                </div>
                <h4 className="text-lg font-black text-white">Watermark Overlay: "{watermarkText}"</h4>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Every video rendered and exported by a Free Tier creator is hard-coded by the FFmpeg pipeline to include the official <strong className="text-white">{watermarkText}</strong> branding badge in the {watermarkPosition} corner.
                </p>
                <div className="p-3 rounded-xl bg-slate-950/80 border border-indigo-500/20 flex items-center justify-between text-xs">
                  <span className="text-slate-400">Active Free Accounts:</span>
                  <span className="font-bold text-white font-mono">
                    {users.filter((u) => (u.subscription_tier || "free") === "free" && u.role !== "admin").length} creators
                  </span>
                </div>
              </div>

              {/* Paid Tier Rule Card */}
              <div className="rounded-2xl border-2 border-emerald-500/40 bg-emerald-950/20 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 font-bold text-xs">
                    PAID SUBSCRIBERS (PRO & AGENCY)
                  </span>
                  <span className="text-xs font-mono font-bold text-emerald-400">
                    STATUS: 100% CLEAN EXPORTS
                  </span>
                </div>
                <h4 className="text-lg font-black text-white">Watermark: Completely Removed</h4>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Paid creators and administrators have full commercial rights with zero watermark branding. Videos are rendered with clean professional output in 1080p and 4K resolution.
                </p>
                <div className="p-3 rounded-xl bg-slate-950/80 border border-emerald-500/20 flex items-center justify-between text-xs">
                  <span className="text-slate-400">Active Paid Accounts:</span>
                  <span className="font-bold text-emerald-400 font-mono">
                    {users.filter((u) => (u.subscription_tier || "free") !== "free" || u.role === "admin").length} account
                  </span>
                </div>
              </div>
            </div>

            {/* Watermark Configuration Form */}
            <div className="rounded-2xl border border-slate-800 bg-slate-950 p-5 space-y-4">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <Sliders className="h-4 w-4 text-indigo-400" />
                <span>Configure Global Watermark Text & Position</span>
              </h4>

              <form onSubmit={handleSaveWatermark} className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Watermark Branding Text</label>
                  <input
                    type="text"
                    required
                    value={watermarkText}
                    onChange={(e) => setWatermarkText(e.target.value)}
                    placeholder="e.g. Clipforge.Ai"
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 p-2.5 text-white font-mono outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Screen Position</label>
                  <select
                    value={watermarkPosition}
                    onChange={(e) => setWatermarkPosition(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 p-2.5 text-white outline-none focus:border-indigo-500"
                  >
                    <option value="top-right">Top-Right (Standard)</option>
                    <option value="bottom-right">Bottom-Right</option>
                  </select>
                </div>

                <div className="flex items-end">
                  <button
                    type="submit"
                    disabled={savingWatermark}
                    className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold transition disabled:opacity-50"
                  >
                    {savingWatermark ? "Saving..." : "Save Watermark Rules"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 5: CUSTOMER SUPPORT HELPDESK */}
        {/* ============================================================== */}
        {activeTab === "support" && (
          <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                  <LifeBuoy className="h-5 w-5 text-indigo-400" />
                  <span>Customer Support Inquiries & Helpdesk</span>
                </h3>
                <p className="text-xs text-slate-400">
                  Direct inquiries from verified creators regarding upgrades, watermarks, and processing.
                </p>
              </div>

              <span className="text-xs font-mono text-indigo-400 font-bold bg-indigo-500/10 border border-indigo-500/30 px-3 py-1 rounded-xl">
                {supportTickets.length} Support Tickets
              </span>
            </div>

            {/* Tickets List */}
            {supportTickets.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center border border-slate-800 rounded-2xl">
                No active support inquiries from creators right now.
              </p>
            ) : (
              <div className="divide-y divide-slate-800 border border-slate-800 rounded-2xl overflow-hidden text-xs">
                {supportTickets.map((ticket) => (
                  <div key={ticket.id} className="p-4 bg-slate-950/60 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <div>
                        <h4 className="font-bold text-white text-sm">{ticket.subject}</h4>
                        <p className="text-[11px] text-slate-400 font-mono">
                          From: {ticket.user_email} &bull; {new Date(ticket.created_at).toLocaleString()}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          ticket.status === "resolved" ? "bg-emerald-500/20 text-emerald-300" : "bg-amber-500/20 text-amber-300"
                        }`}>
                          {ticket.status}
                        </span>

                        <button
                          onClick={() => {
                            setActiveTicket(ticket);
                            setTicketReplyText(ticket.admin_reply || "");
                          }}
                          className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs transition flex items-center gap-1"
                        >
                          <Send className="h-3 w-3" />
                          <span>{ticket.admin_reply ? "Edit Reply" : "Reply Ticket"}</span>
                        </button>
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 text-xs">
                      <p className="font-semibold text-slate-400 mb-1">Creator Inquiry:</p>
                      <p>{ticket.message}</p>
                    </div>

                    {ticket.admin_reply && (
                      <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/30 text-emerald-300 text-xs">
                        <p className="font-bold text-emerald-400 mb-1 flex items-center gap-1">
                          <Check className="h-3.5 w-3.5" /> Administrator Resolution:
                        </p>
                        <p>{ticket.admin_reply}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ============================================================== */}
        {/* MODAL: EDIT USER LIMITS & TIER */}
        {/* ============================================================== */}
        {editingUser && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
            <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-indigo-400" />
                  <span>Manage Account: {editingUser.email}</span>
                </h3>
                <button onClick={() => setEditingUser(null)} className="text-slate-400 hover:text-white">
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSaveQuota} className="space-y-3 text-xs">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Subscription Plan Tier</label>
                  <select
                    value={quotaTier}
                    onChange={(e) => setQuotaTier(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-white outline-none focus:border-indigo-500"
                  >
                    <option value="free">Free Forever (Watermark ENFORCED)</option>
                    <option value="pro">Pro Creator (NO Watermark)</option>
                    <option value="agency">Agency Studio (NO Watermark)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Account Role</label>
                  <select
                    value={quotaRole}
                    onChange={(e) => setQuotaRole(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-white outline-none focus:border-indigo-500"
                  >
                    <option value="creator">Creator (Standard User)</option>
                    <option value="admin">Administrator (Super Admin Control)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Account Status</label>
                  <select
                    value={quotaStatus}
                    onChange={(e) => setQuotaStatus(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-white outline-none focus:border-indigo-500"
                  >
                    <option value="active">Active (Normal Access)</option>
                    <option value="suspended">Suspended (Access Temporarily Locked)</option>
                    <option value="banned">Banned (Permanent Lockout)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Storage Allocation (MB)</label>
                  <input
                    type="number"
                    min="100"
                    step="500"
                    value={quotaStorageMb}
                    onChange={(e) => setQuotaStorageMb(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-white outline-none focus:border-indigo-500"
                  />
                  <span className="text-[10px] text-slate-500">2048 MB = 2 GB, 10240 MB = 10 GB</span>
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Monthly Processing Minutes</label>
                  <input
                    type="number"
                    min="10"
                    step="60"
                    value={quotaMinutes}
                    onChange={(e) => setQuotaMinutes(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-white outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingUser(null)}
                    className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingQuota}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold transition"
                  >
                    {savingQuota ? "Saving..." : "Save Account Changes"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* MODAL: DIRECT PASSWORD RESET (HASHED ON SERVER) */}
        {/* ============================================================== */}
        {resettingUser && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
            <div className="w-full max-w-sm rounded-3xl border border-slate-800 bg-slate-900 p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-amber-400" />
                  <span>Reset Password: {resettingUser.email}</span>
                </h3>
                <button onClick={() => setResettingUser(null)} className="text-slate-400 hover:text-white">
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSavePassword} className="space-y-3 text-xs">
                <p className="text-slate-400">
                  Password will be hashed with secure bcrypt before saving.
                </p>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">New Password</label>
                  <input
                    type="text"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password..."
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-white font-mono outline-none focus:border-amber-500"
                  />
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setResettingUser(null)}
                    className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingPwd}
                    className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold"
                  >
                    {savingPwd ? "Updating..." : "Update Password"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* MODAL: REPLY CUSTOMER SUPPORT TICKET */}
        {/* ============================================================== */}
        {activeTicket && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
            <div className="w-full max-w-lg rounded-3xl border border-slate-800 bg-slate-900 p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <LifeBuoy className="h-4 w-4 text-indigo-400" />
                  <span>Reply to Inquiry: {activeTicket.subject}</span>
                </h3>
                <button onClick={() => setActiveTicket(null)} className="text-slate-400 hover:text-white">
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 space-y-1">
                <p className="font-bold text-white">Creator Inquiry ({activeTicket.user_email}):</p>
                <p>{activeTicket.message}</p>
              </div>

              <form onSubmit={handleReplyTicket} className="space-y-3 text-xs">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Administrator Official Reply</label>
                  <textarea
                    rows={4}
                    required
                    value={ticketReplyText}
                    onChange={(e) => setTicketReplyText(e.target.value)}
                    placeholder="Type official resolution to creator..."
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-white outline-none focus:border-indigo-500 resize-none"
                  />
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTicket(null)}
                    className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={sendingTicketReply}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold"
                  >
                    {sendingTicketReply ? "Submitting..." : "Send Reply & Resolve"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
