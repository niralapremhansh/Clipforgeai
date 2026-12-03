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
  Film,
  CreditCard,
  Lock,
  Save
} from "lucide-react";

export default function SuperAdminPanel() {
  // Navigation Tabs: Only Admin Modules
  const [activeTab, setActiveTab] = useState<"overview" | "accounts" | "analytics" | "watermark" | "payments" | "support" | "security">("overview");
  const [securityLogsData, setSecurityLogsData] = useState<{ log_file: string; size_bytes: number; count: number; entries: any[] } | null>(null);
  const [loadingSecurityLogs, setLoadingSecurityLogs] = useState(false);

  // Telemetry & Platform KPIs
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [emergencyData, setEmergencyData] = useState<any>(null);

  // Payment Gateway & Receiving Account Control (Admin Only)
  const [pgConfig, setPgConfig] = useState<any>(null);
  const [pgActiveGateway, setPgActiveGateway] = useState<"razorpay" | "stripe">("razorpay");
  const [pgYoupiToggle, setPgYoupiToggle] = useState(true);
  const [pgYoupiUrl, setPgYoupiUrl] = useState("");
  const [pgMerchantId, setPgMerchantId] = useState("");
  const [pgReceivingUpi, setPgReceivingUpi] = useState("");
  const [pgAccountLabel, setPgAccountLabel] = useState("Primary Merchant Account");
  const [pgApiKeyInput, setPgApiKeyInput] = useState("");
  const [pgWebhookSecretInput, setPgWebhookSecretInput] = useState("");
  const [pgRazorpayEnabled, setPgRazorpayEnabled] = useState(true);
  const [pgRazorpayKeyId, setPgRazorpayKeyId] = useState("");
  const [pgRazorpayKeySecretInput, setPgRazorpayKeySecretInput] = useState("");
  const [pgRazorpayAccountLabel, setPgRazorpayAccountLabel] = useState("Primary Razorpay Settlement");
  const [pgRazorpaySettlementBank, setPgRazorpaySettlementBank] = useState("");
  const [pgStripeEnabled, setPgStripeEnabled] = useState(true);
  const [savingPg, setSavingPg] = useState(false);

  // Payout / Settlement Accounts Manager (Add, Enable/Disable, Set Default)
  const [showAddAccountForm, setShowAddAccountForm] = useState(false);
  const [newAccGateway, setNewAccGateway] = useState<"razorpay" | "youpi" | "stripe">("razorpay");
  const [newAccLabel, setNewAccLabel] = useState("");
  const [newAccHolder, setNewAccHolder] = useState("");
  const [newAccBankName, setNewAccBankName] = useState("");
  const [newAccDestination, setNewAccDestination] = useState("");
  const [newAccIfsc, setNewAccIfsc] = useState("");
  const [newAccKeyId, setNewAccKeyId] = useState("");
  const [newAccKeySecret, setNewAccKeySecret] = useState("");
  const [newAccIsDefault, setNewAccIsDefault] = useState(true);
  const [savingAccount, setSavingAccount] = useState(false);
  type PlanEditDraft = {
    price_inr_rupees: number;
    price_usd_dollars: number;
    storage_mb: number;
    minutes_limit: number;
    daily_minutes_limit: number;
    max_duration_minutes: number;
    concurrency_limit: number;
    retention_days: number;
  };
  const [planEdits, setPlanEdits] = useState<Record<string, PlanEditDraft>>({
    free: { price_inr_rupees: 0, price_usd_dollars: 0, storage_mb: 2048, minutes_limit: 150, daily_minutes_limit: 5, max_duration_minutes: 30, concurrency_limit: 1, retention_days: 1 },
    starter: { price_inr_rupees: 249, price_usd_dollars: 3, storage_mb: 10240, minutes_limit: 1800, daily_minutes_limit: 60, max_duration_minutes: 120, concurrency_limit: 1, retention_days: 3 },
    creator: { price_inr_rupees: 499, price_usd_dollars: 6, storage_mb: 25600, minutes_limit: 3600, daily_minutes_limit: 120, max_duration_minutes: 240, concurrency_limit: 2, retention_days: 7 },
    pro: { price_inr_rupees: 999, price_usd_dollars: 12, storage_mb: 51200, minutes_limit: 7200, daily_minutes_limit: 240, max_duration_minutes: 240, concurrency_limit: 3, retention_days: 15 },
    business: { price_inr_rupees: 1999, price_usd_dollars: 24, storage_mb: 102400, minutes_limit: 14400, daily_minutes_limit: 480, max_duration_minutes: 240, concurrency_limit: 5, retention_days: 30 },
  });
  const [savingPlanId, setSavingPlanId] = useState<string | null>(null);

  const fetchPaymentSettings = async () => {
    try {
      const res = await api.get("/admin/payment-settings");
      const d = res.data;
      setPgConfig(d);
      setPgActiveGateway(d.active_gateway || "youpi");
      setPgYoupiToggle(Boolean(d.youpi_toggle));
      setPgYoupiUrl(d.youpi_api_url || "");
      setPgMerchantId(d.youpi_merchant_id || "");
      setPgReceivingUpi(d.youpi_receiving_upi || "");
      setPgAccountLabel(d.youpi_account_label || "Primary Merchant Account");
      setPgRazorpayEnabled(d.razorpay_enabled !== false);
      setPgRazorpayKeyId(d.razorpay_key_id || "");
      setPgRazorpayAccountLabel(d.razorpay_account_label || "Primary Razorpay Settlement");
      setPgRazorpaySettlementBank(d.razorpay_settlement_bank || "");
      setPgStripeEnabled(d.stripe_enabled !== false);
      if (d.plans) {
        const nextEdits: any = {};
        for (const pid of ["free", "starter", "creator", "pro", "business"]) {
          const p = d.plans[pid];
          if (p) {
            nextEdits[pid] = {
              price_inr_rupees: Math.round((p.amount_inr || 0) / 100),
              price_usd_dollars: Number(((p.amount_usd || 0) / 100).toFixed(2)),
              storage_mb: Number(p.storage_mb || 2048),
              minutes_limit: Number(p.minutes || 150),
              daily_minutes_limit: Number(p.daily_minutes_limit || 5),
              max_duration_minutes: Number(p.max_duration_minutes || 30),
              concurrency_limit: Number(p.concurrency_limit || 1),
              retention_days: Number(p.retention_days || 1),
            };
          }
        }
        setPlanEdits((prev) => ({ ...prev, ...nextEdits }));
      }
    } catch (e) {
      console.error("Failed to fetch admin payment settings", e);
    }
  };

  const handleSavePlanPricing = async (pid: string) => {
    const draft = planEdits[pid];
    if (!draft) return;
    setSavingPlanId(pid);
    try {
      await api.put(`/admin/plans/${pid}`, draft);
      alert(`${pid.toUpperCase()} monthly plan price & limits updated!`);
      await fetchPaymentSettings();
    } catch (err: any) {
      alert(err?.response?.data?.detail || "Failed to update plan pricing.");
    } finally {
      setSavingPlanId(null);
    }
  };

  const handleSavePaymentSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPg(true);
    try {
      const payload: any = {
        active_gateway: pgActiveGateway,
        youpi_toggle: pgYoupiToggle,
        youpi_api_url: pgYoupiUrl,
        youpi_merchant_id: pgMerchantId,
        youpi_receiving_upi: pgReceivingUpi,
        youpi_account_label: pgAccountLabel,
        razorpay_enabled: pgRazorpayEnabled,
        razorpay_key_id: pgRazorpayKeyId,
        razorpay_account_label: pgRazorpayAccountLabel,
        razorpay_settlement_bank: pgRazorpaySettlementBank,
        stripe_enabled: pgStripeEnabled,
      };
      if (pgApiKeyInput.trim()) payload.youpi_merchant_api_key = pgApiKeyInput.trim();
      if (pgWebhookSecretInput.trim()) payload.youpi_webhook_secret = pgWebhookSecretInput.trim();
      if (pgRazorpayKeySecretInput.trim()) payload.razorpay_key_secret = pgRazorpayKeySecretInput.trim();
      const res = await api.put("/admin/payment-settings", payload);
      setPgConfig(res.data);
      setPgApiKeyInput("");
      setPgWebhookSecretInput("");
      setPgRazorpayKeySecretInput("");
      alert("Payment gateway & receiving account settings encrypted and saved!");
    } catch (err: any) {
      alert(err?.response?.data?.detail || "Failed to save payment settings.");
    } finally {
      setSavingPg(false);
    }
  };

  const handleAddPayoutAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAccLabel.trim()) return;
    setSavingAccount(true);
    try {
      const res = await api.post("/admin/payment-accounts", {
        gateway: newAccGateway,
        label: newAccLabel.trim(),
        account_holder: newAccHolder.trim(),
        bank_name: newAccBankName.trim(),
        destination: newAccDestination.trim(),
        ifsc: newAccIfsc.trim(),
        key_id: newAccKeyId.trim(),
        key_secret: newAccKeySecret.trim(),
        enabled: true,
        is_default: newAccIsDefault,
      });
      if (res.data?.settings) {
        setPgConfig(res.data.settings);
        await fetchPaymentSettings();
      }
      setNewAccLabel("");
      setNewAccHolder("");
      setNewAccBankName("");
      setNewAccDestination("");
      setNewAccIfsc("");
      setNewAccKeyId("");
      setNewAccKeySecret("");
      setShowAddAccountForm(false);
    } catch (err: any) {
      alert(err?.response?.data?.detail || "Failed to add payout account.");
    } finally {
      setSavingAccount(false);
    }
  };

  const handleTogglePayoutAccount = async (acc: any) => {
    try {
      const res = await api.patch(`/admin/payment-accounts/${acc.id}`, { enabled: !acc.enabled });
      if (res.data?.settings) setPgConfig(res.data.settings);
    } catch (err: any) {
      alert(err?.response?.data?.detail || "Failed to toggle account.");
    }
  };

  const handleSetDefaultPayoutAccount = async (acc: any) => {
    try {
      const res = await api.patch(`/admin/payment-accounts/${acc.id}`, { is_default: true, enabled: true });
      if (res.data?.settings) {
        setPgConfig(res.data.settings);
        await fetchPaymentSettings();
      }
    } catch (err: any) {
      alert(err?.response?.data?.detail || "Failed to activate account.");
    }
  };

  const handleDeletePayoutAccount = async (accountId: string) => {
    try {
      const res = await api.delete(`/admin/payment-accounts/${accountId}`);
      if (res.data?.settings) setPgConfig(res.data.settings);
    } catch (err: any) {
      alert(err?.response?.data?.detail || "Failed to delete account.");
    }
  };

  const handleAdminVerifyTx = async (orderId: string, decision: "verified" | "rejected") => {
    let reason: string | undefined;
    if (decision === "rejected") {
      const input = prompt("Enter rejection reason (required):");
      if (!input || !input.trim()) return;
      reason = input.trim();
    }
    try {
      await api.post("/payments/youpi/admin-verify", { order_id: orderId, decision, reason });
      await fetchPaymentSettings();
    } catch (err: any) {
      alert(err?.response?.data?.detail || "Verification action failed.");
    }
  };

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
      if (!silent) console.warn("Dashboard fetch notice:", e?.message || e);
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
    else if (activeTab === "payments") fetchPaymentSettings();
    else if (activeTab === "support") fetchSupportTickets();
    else if (activeTab === "security") fetchSecurityLogs();
  }, [activeTab]);

  const fetchSecurityLogs = async () => {
    setLoadingSecurityLogs(true);
    try {
      const res = await api.get("/admin/security-logs?limit=200");
      setSecurityLogsData(res.data);
    } catch (e) {
      console.error("Failed to fetch security logs", e);
    } finally {
      setLoadingSecurityLogs(false);
    }
  };

  const handleDownloadSecurityLog = async () => {
    try {
      const res = await api.get("/admin/security-logs/download", { responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement("a");
      a.href = url;
      a.download = "admin_security.log";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      alert("Failed to download admin_security.log");
    }
  };

  const [userPlanDrafts, setUserPlanDrafts] = useState<Record<string, { plan_id: string; duration_days: number }>>({});
  const [sendingReminders, setSendingReminders] = useState(false);

  // Admin 5-Tier Plan Manager (Free / Starter / Creator / Pro / Business + Days)
  const handleSetUserPlan = async (user: any, planId: string, durationDays: number) => {
    try {
      await api.post(`/admin/users/${user.id}/set-plan`, {
        plan_id: planId,
        duration_days: planId === "free" ? 0 : Math.max(1, durationDays || 30),
      });
      notifySuccess(`Updated ${user.email} to ${planId.toUpperCase()} (${planId === "free" ? "Free" : `${durationDays} days`}).`);
      fetchAccounts(true);
      fetchWatermarkSettings();
      fetchDashboardData(true);
      fetchUploadsAnalytics(true);
    } catch (err: any) {
      notifyError(err?.response?.data?.detail || "Failed to update user plan.");
    }
  };

  const handleSendExpiryReminders = async () => {
    setSendingReminders(true);
    try {
      const res = await api.post("/admin/subscriptions/send-expiry-reminders");
      const d = res.data || {};
      notifySuccess(`Expiry check done: ${d.checked ?? 0} expiring in <=5 days, ${d.sent ?? 0} email(s) sent.`);
      fetchAccounts(true);
    } catch (err: any) {
      notifyError(err?.response?.data?.detail || "Failed to send expiry reminders.");
    } finally {
      setSendingReminders(false);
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
            { id: "payments", label: "💳 Payment Gateways & Setup", icon: CreditCard },
            { id: "support", label: `🎧 Customer Support (${supportTickets.length})`, icon: LifeBuoy },
            { id: "security", label: "🔐 Security Logs", icon: Lock },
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

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleSendExpiryReminders}
                  disabled={sendingReminders}
                  className="text-xs font-bold text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 px-3 py-1.5 rounded-xl transition disabled:opacity-50"
                >
                  {sendingReminders ? "Sending Reminders..." : "Send 5-Day Expiry Emails"}
                </button>
                <span className="text-xs font-mono text-emerald-400 font-bold bg-emerald-500/10 border border-emerald-500/30 px-3 py-1 rounded-xl">
                  {users.length} Verified Accounts Registered
                </span>
              </div>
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
                            {u.days_remaining !== null && u.days_remaining !== undefined && (
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full w-fit ${
                                  u.days_remaining === 0
                                    ? "bg-red-500/15 text-red-400 border border-red-500/30"
                                    : u.days_remaining <= 5
                                    ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                                    : "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                                }`}
                              >
                                {u.days_remaining === 0 ? "Expired" : `${u.days_remaining}d left`}
                                {u.expiry_reminder_sent ? " • Mail Sent" : ""}
                              </span>
                            )}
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
                          <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                            {/* 5-Tier Plan & Days Manager */}
                            {u.role !== "admin" && (() => {
                              const draft = userPlanDrafts[u.id] || {
                                plan_id: (u.subscription_tier || "free").toLowerCase(),
                                duration_days: u.days_remaining && u.days_remaining > 0 ? u.days_remaining : 30,
                              };
                              return (
                                <div className="inline-flex items-center gap-1 bg-slate-900 border border-slate-700 rounded-lg p-1">
                                  <select
                                    value={draft.plan_id}
                                    onChange={(e) =>
                                      setUserPlanDrafts((prev) => ({
                                        ...prev,
                                        [u.id]: { ...draft, plan_id: e.target.value },
                                      }))
                                    }
                                    className="bg-slate-950 text-white text-[11px] rounded px-1.5 py-1 border border-slate-700 outline-none"
                                  >
                                    <option value="free">Free</option>
                                    <option value="starter">Starter</option>
                                    <option value="creator">Creator</option>
                                    <option value="pro">Pro</option>
                                    <option value="business">Business</option>
                                  </select>
                                  {draft.plan_id !== "free" && (
                                    <input
                                      type="number"
                                      min={1}
                                      max={365}
                                      value={draft.duration_days}
                                      onChange={(e) =>
                                        setUserPlanDrafts((prev) => ({
                                          ...prev,
                                          [u.id]: { ...draft, duration_days: Number(e.target.value) || 30 },
                                        }))
                                      }
                                      title="Plan Duration (Days)"
                                      className="w-12 bg-slate-950 text-white text-[11px] rounded px-1.5 py-1 border border-slate-700 outline-none"
                                    />
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleSetUserPlan(u, draft.plan_id, draft.duration_days)}
                                    className="px-2 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold transition"
                                  >
                                    Set Plan
                                  </button>
                                </div>
                              );
                            })()}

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

        {/* TAB 6 (ADMIN ONLY): PAYMENT GATEWAYS, RECEIVING ACCOUNT & YOUPI-PG SETUP */}
        {activeTab === "payments" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left 7 Cols: Receiving Account & Gateway Control Form */}
              <form
                onSubmit={handleSavePaymentSettings}
                className="lg:col-span-7 rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-5"
              >
                <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-4">
                  <div>
                    <h3 className="text-base font-bold text-white flex items-center gap-2">
                      <CreditCard className="h-5 w-5 text-emerald-400" />
                      <span>Payment Gateway &amp; Receiving Account Control</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                      Configure which merchant account &amp; UPI VPA collects paid subscriptions. Secrets are encrypted at rest and never exposed to users.
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase border ${
                      pgConfig?.razorpay_configured
                        ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                        : "bg-amber-500/15 text-amber-300 border-amber-500/30"
                    }`}
                  >
                    {pgConfig?.razorpay_configured ? "Razorpay Ready" : "Sandbox Mode"}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 text-xs">
                  <label className="space-y-1">
                    <span className="text-slate-300 font-semibold block">Default Checkout Gateway</span>
                    <select
                      value={pgActiveGateway}
                      onChange={(e) => setPgActiveGateway(e.target.value as any)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white outline-none"
                    >
                      <option value="razorpay">Razorpay (INR / UPI / Cards / Netbanking)</option>
                      <option value="stripe">Stripe (Global USD)</option>
                    </select>
                  </label>
                </div>

                {/* Razorpay Instant Settlement & API Credentials */}
                <div className="rounded-xl border border-indigo-500/25 bg-slate-950/60 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-indigo-300">Razorpay Settlement Account &amp; Instant Keys</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      pgConfig?.razorpay_configured ? "bg-emerald-500/15 text-emerald-400" : "bg-amber-500/15 text-amber-300"
                    }`}>
                      {pgConfig?.razorpay_configured ? "Razorpay Live/Test Keys Saved" : "Sandbox Mode (No Keys)"}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <label className="space-y-1">
                      <span className="text-slate-300 font-semibold block">Razorpay Settlement Label</span>
                      <input
                        type="text"
                        value={pgRazorpayAccountLabel}
                        onChange={(e) => setPgRazorpayAccountLabel(e.target.value)}
                        placeholder="e.g. HDFC Business Current A/C"
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white outline-none focus:border-indigo-500"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-300 font-semibold block">Bank Account / Settlement Details</span>
                      <input
                        type="text"
                        value={pgRazorpaySettlementBank}
                        onChange={(e) => setPgRazorpaySettlementBank(e.target.value)}
                        placeholder="e.g. HDFC ••4521 (IFSC: HDFC0001234)"
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white outline-none focus:border-indigo-500"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-300 font-semibold block">Razorpay Key ID</span>
                      <input
                        type="text"
                        value={pgRazorpayKeyId}
                        onChange={(e) => setPgRazorpayKeyId(e.target.value)}
                        placeholder="rzp_live_... or rzp_test_..."
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white font-mono outline-none focus:border-indigo-500"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-300 font-semibold flex items-center justify-between">
                        <span>Razorpay Key Secret</span>
                        {pgConfig?.razorpay_has_secret && (
                          <span className="text-[10px] text-emerald-400 font-mono">Saved: {pgConfig.razorpay_secret_masked}</span>
                        )}
                      </span>
                      <input
                        type="password"
                        value={pgRazorpayKeySecretInput}
                        onChange={(e) => setPgRazorpayKeySecretInput(e.target.value)}
                        placeholder={pgConfig?.razorpay_has_secret ? "Leave blank to keep saved secret" : "Paste Razorpay Key Secret"}
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white outline-none focus:border-indigo-500"
                      />
                    </label>
                  </div>
                </div>

                {/* Gateway Enable / Disable Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-xs">
                  <label className={`flex items-center justify-between rounded-xl border px-3 py-2.5 cursor-pointer ${pgRazorpayEnabled ? "border-indigo-500/40 bg-indigo-500/10 text-indigo-200" : "border-slate-800 bg-slate-950 text-slate-400"}`}>
                    <span className="font-semibold">Razorpay Instant (INR / UPI / Cards)</span>
                    <input type="checkbox" checked={pgRazorpayEnabled} onChange={(e) => setPgRazorpayEnabled(e.target.checked)} className="accent-indigo-500" />
                  </label>
                  <label className={`flex items-center justify-between rounded-xl border px-3 py-2.5 cursor-pointer ${pgStripeEnabled ? "border-pink-500/40 bg-pink-500/10 text-pink-200" : "border-slate-800 bg-slate-950 text-slate-400"}`}>
                    <span className="font-semibold">Stripe USD (Global Cards)</span>
                    <input type="checkbox" checked={pgStripeEnabled} onChange={(e) => setPgStripeEnabled(e.target.checked)} className="accent-pink-500" />
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={savingPg}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 py-3 text-xs font-bold text-white shadow transition disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  {savingPg ? "Encrypting & Saving..." : "Save Payment Gateway Settings"}
                </button>
              </form>

              {/* Right 5 Cols: Admin-Only Setup & Security Guide */}
              <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4 text-xs">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Lock className="h-4 w-4 text-indigo-400" />
                  <span>Razorpay &amp; Stripe Setup Guide (Admin Only)</span>
                </h3>
                <ol className="space-y-2.5 text-slate-300 list-decimal list-inside leading-relaxed">
                  <li>
                    <strong>Razorpay Keys:</strong> Copy your <code className="text-indigo-300">Key ID</code> (`rzp_live_...` or `rzp_test_...`) and <code className="text-indigo-300">Key Secret</code> from Razorpay Dashboard &rarr; Account &amp; Settings &rarr; API Keys.
                  </li>
                  <li>
                    <strong>Bank Settlement:</strong> Razorpay automatically settles captured UPI/Card payments to the bank account linked in your Razorpay Dashboard (tracked here in <em>Receiving &amp; Settlement Accounts</em>).
                  </li>
                  <li>
                    <strong>Security Enforced Automatically:</strong> Server-side plan price lookup, HMAC-SHA256 signature verification, atomic single-use coupons, and encrypted secrets at rest.
                  </li>
                </ol>
              </div>
            </div>

            {/* Receiving & Settlement Accounts Manager */}
            <div className="rounded-2xl border border-emerald-500/30 bg-slate-900/80 p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <CreditCard className="h-5 w-5 text-emerald-400" />
                    <span>Receiving &amp; Settlement Accounts (Where Money Goes)</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Manage which bank account / UPI / Razorpay account receives payments, add new accounts, or enable/disable them anytime.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddAccountForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-bold text-white transition shrink-0"
                >
                  {showAddAccountForm ? "Cancel" : "+ Add Account"}
                </button>
              </div>

              {/* Active Payout Summary */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-indigo-500/30 bg-slate-950/70 p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-indigo-300 font-bold">Razorpay Settlement Account</div>
                    <div className="text-sm font-bold text-white mt-0.5">{pgConfig?.razorpay_account_label || "Primary Razorpay Settlement"}</div>
                    <div className="text-slate-400 mt-0.5">{pgConfig?.razorpay_settlement_bank || "Bank / A/C summary not set yet"}</div>
                    {pgConfig?.razorpay_key_id && <div className="text-[11px] text-emerald-400 font-mono mt-1">Key: {pgConfig.razorpay_key_id}</div>}
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${pgRazorpayEnabled ? "bg-emerald-500/15 text-emerald-400" : "bg-slate-800 text-slate-400"}`}>
                    {pgRazorpayEnabled ? "ENABLED" : "DISABLED"}
                  </span>
                </div>
                <div className="rounded-xl border border-pink-500/30 bg-slate-950/70 p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-pink-300 font-bold">Stripe Global Settlement</div>
                    <div className="text-sm font-bold text-white mt-0.5">International USD Cards</div>
                    <div className="text-slate-400 mt-0.5">{pgConfig?.stripe_configured ? "Stripe API Keys Configured" : "Sandbox / Env Keys"}</div>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${pgStripeEnabled ? "bg-emerald-500/15 text-emerald-400" : "bg-slate-800 text-slate-400"}`}>
                    {pgStripeEnabled ? "ENABLED" : "DISABLED"}
                  </span>
                </div>
              </div>

              {/* Add New Account Form */}
              {showAddAccountForm && (
                <form onSubmit={handleAddPayoutAccount} className="rounded-xl border border-indigo-500/40 bg-slate-950/90 p-4 space-y-3 text-xs">
                  <div className="text-xs font-bold text-indigo-300">Add New Payout / Settlement Account</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className="space-y-1">
                      <span className="text-slate-300 font-semibold block">Gateway</span>
                      <select
                        value={newAccGateway}
                        onChange={(e) => setNewAccGateway(e.target.value as any)}
                        className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white outline-none"
                      >
                        <option value="razorpay">Razorpay</option>
                        <option value="stripe">Stripe</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-300 font-semibold block">Account Label *</span>
                      <input
                        type="text"
                        required
                        value={newAccLabel}
                        onChange={(e) => setNewAccLabel(e.target.value)}
                        placeholder="e.g. HDFC Business Current"
                        className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white outline-none"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-300 font-semibold block">Account Holder Name</span>
                      <input
                        type="text"
                        value={newAccHolder}
                        onChange={(e) => setNewAccHolder(e.target.value)}
                        placeholder="e.g. Premhansh Kumar"
                        className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white outline-none"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-300 font-semibold block">Bank Name</span>
                      <input
                        type="text"
                        value={newAccBankName}
                        onChange={(e) => setNewAccBankName(e.target.value)}
                        placeholder="e.g. HDFC Bank / Axis Bank"
                        className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white outline-none"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-300 font-semibold block">Account No. / UPI ID</span>
                      <input
                        type="text"
                        value={newAccDestination}
                        onChange={(e) => setNewAccDestination(e.target.value)}
                        placeholder="e.g. ••••4521 or name@okaxis"
                        className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white font-mono outline-none"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-300 font-semibold block">IFSC Code</span>
                      <input
                        type="text"
                        value={newAccIfsc}
                        onChange={(e) => setNewAccIfsc(e.target.value)}
                        placeholder="e.g. HDFC0001234"
                        className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white font-mono uppercase outline-none"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-300 font-semibold block">Gateway Key ID / Merchant ID</span>
                      <input
                        type="text"
                        value={newAccKeyId}
                        onChange={(e) => setNewAccKeyId(e.target.value)}
                        placeholder="rzp_live_... or Merchant UUID"
                        className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white font-mono outline-none"
                      />
                    </label>
                    <label className="space-y-1 sm:col-span-2">
                      <span className="text-slate-300 font-semibold block">Key Secret / API Key (Encrypted at Rest)</span>
                      <input
                        type="password"
                        value={newAccKeySecret}
                        onChange={(e) => setNewAccKeySecret(e.target.value)}
                        placeholder="Optional: Razorpay Key Secret or YouPI API Key"
                        className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white outline-none"
                      />
                    </label>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <label className="inline-flex items-center gap-2 cursor-pointer text-slate-300">
                      <input type="checkbox" checked={newAccIsDefault} onChange={(e) => setNewAccIsDefault(e.target.checked)} className="accent-emerald-500" />
                      <span>Set as Active Default Account for this Gateway</span>
                    </label>
                    <button
                      type="submit"
                      disabled={savingAccount}
                      className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-2 font-bold text-white transition disabled:opacity-50"
                    >
                      {savingAccount ? "Saving..." : "Save Account"}
                    </button>
                  </div>
                </form>
              )}

              {/* Saved Accounts List */}
              {(pgConfig?.payout_accounts || []).length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/40 p-4 text-center text-xs text-slate-400">
                  No extra payout accounts saved yet. Click <strong>+ Add Account</strong> to add &amp; manage Razorpay / UPI bank accounts.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {(pgConfig?.payout_accounts || []).map((acc: any) => (
                    <div key={acc.id} className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 font-bold uppercase text-[10px]">
                            {acc.gateway}
                          </span>
                          <span className="font-bold text-white text-sm">{acc.label}</span>
                          {acc.is_default && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold text-[10px]">
                              ACTIVE DEFAULT
                            </span>
                          )}
                          <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${acc.enabled ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/15 text-rose-400"}`}>
                            {acc.enabled ? "ENABLED" : "DISABLED"}
                          </span>
                        </div>
                        <div className="text-slate-400">
                          {[acc.account_holder, acc.bank_name, acc.destination, acc.ifsc].filter(Boolean).join(" • ") || "No bank details"}
                          {acc.key_id ? ` • Key: ${acc.key_id}` : ""}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {!acc.is_default && (
                          <button
                            type="button"
                            onClick={() => handleSetDefaultPayoutAccount(acc)}
                            className="rounded-lg bg-emerald-600/90 hover:bg-emerald-500 px-3 py-1.5 font-semibold text-white transition"
                          >
                            Set Active
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleTogglePayoutAccount(acc)}
                          className={`rounded-lg px-3 py-1.5 font-semibold transition ${
                            acc.enabled
                              ? "bg-amber-500/20 text-amber-300 hover:bg-amber-500/30"
                              : "bg-indigo-500/20 text-indigo-300 hover:bg-indigo-500/30"
                          }`}
                        >
                          {acc.enabled ? "Disable" : "Enable"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePayoutAccount(acc.id)}
                          className="rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 px-3 py-1.5 font-semibold transition"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Monthly Subscription Plan Pricing & Quota Control */}
            <div className="rounded-2xl border border-indigo-500/30 bg-slate-900/80 p-6 space-y-4">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Crown className="h-5 w-5 text-amber-400" />
                  <span>Monthly Subscription Pricing &amp; Quota Control</span>
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Set how much each plan costs per month (₹ INR / $ USD) and its Storage &amp; Processing limits. Changes apply live to Pricing &amp; Checkout.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
                {(["free", "starter", "creator", "pro", "business"] as const).map((pid) => {
                  const draft = planEdits[pid];
                  const isFree = pid === "free";
                  const labelMap: Record<string, string> = {
                    free: "Free",
                    starter: "Starter",
                    creator: "Creator",
                    pro: "Pro",
                    business: "Business",
                  };
                  return (
                    <div key={pid} className="rounded-xl border border-slate-800 bg-slate-950/80 p-4 space-y-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-white uppercase tracking-wider">
                          {labelMap[pid]}
                        </span>
                        <span className="text-[11px] font-bold text-indigo-400">
                          {isFree ? "₹0 / mo" : `₹${draft.price_inr_rupees} / mo`}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <label className="space-y-1">
                          <span className="text-slate-400 block">Monthly ₹</span>
                          <input
                            type="number"
                            min={0}
                            disabled={isFree}
                            value={draft.price_inr_rupees}
                            onChange={(e) => {
                              const inr = Math.max(0, Number(e.target.value) || 0);
                              const autoUsd = inr === 0 ? 0 : Number((inr / 85).toFixed(2));
                              setPlanEdits((prev) => ({
                                ...prev,
                                [pid]: { ...prev[pid], price_inr_rupees: inr, price_usd_dollars: autoUsd },
                              }));
                            }}
                            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-white disabled:opacity-50"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-slate-400 block">Monthly $</span>
                          <input
                            type="number"
                            step="0.01"
                            min={0}
                            disabled={isFree}
                            value={draft.price_usd_dollars}
                            onChange={(e) =>
                              setPlanEdits((prev) => ({
                                ...prev,
                                [pid]: { ...prev[pid], price_usd_dollars: Number(e.target.value) },
                              }))
                            }
                            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-white disabled:opacity-50"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-slate-400 block">Daily (min)</span>
                          <input
                            type="number"
                            min={1}
                            value={draft.daily_minutes_limit}
                            onChange={(e) =>
                              setPlanEdits((prev) => ({
                                ...prev,
                                [pid]: { ...prev[pid], daily_minutes_limit: Number(e.target.value) },
                              }))
                            }
                            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-white"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-slate-400 block">Monthly (min)</span>
                          <input
                            type="number"
                            min={10}
                            value={draft.minutes_limit}
                            onChange={(e) =>
                              setPlanEdits((prev) => ({
                                ...prev,
                                [pid]: { ...prev[pid], minutes_limit: Number(e.target.value) },
                              }))
                            }
                            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-white"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-slate-400 block">Max Video (m)</span>
                          <input
                            type="number"
                            min={5}
                            value={draft.max_duration_minutes}
                            onChange={(e) =>
                              setPlanEdits((prev) => ({
                                ...prev,
                                [pid]: { ...prev[pid], max_duration_minutes: Number(e.target.value) },
                              }))
                            }
                            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-white"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-slate-400 block">Concurrency</span>
                          <input
                            type="number"
                            min={1}
                            max={20}
                            value={draft.concurrency_limit}
                            onChange={(e) =>
                              setPlanEdits((prev) => ({
                                ...prev,
                                [pid]: { ...prev[pid], concurrency_limit: Number(e.target.value) },
                              }))
                            }
                            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-white"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-slate-400 block">Retention (d)</span>
                          <input
                            type="number"
                            min={1}
                            value={draft.retention_days}
                            onChange={(e) =>
                              setPlanEdits((prev) => ({
                                ...prev,
                                [pid]: { ...prev[pid], retention_days: Number(e.target.value) },
                              }))
                            }
                            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-white"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-slate-400 block">Storage (MB)</span>
                          <input
                            type="number"
                            min={100}
                            value={draft.storage_mb}
                            onChange={(e) =>
                              setPlanEdits((prev) => ({
                                ...prev,
                                [pid]: { ...prev[pid], storage_mb: Number(e.target.value) },
                              }))
                            }
                            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-white"
                          />
                        </label>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSavePlanPricing(pid)}
                        disabled={savingPlanId === pid}
                        className="w-full rounded-lg bg-indigo-600 hover:bg-indigo-500 py-2 text-xs font-bold text-white transition disabled:opacity-50"
                      >
                        {savingPlanId === pid ? "Saving..." : `Save ${labelMap[pid]}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Subscription Transactions & Manual UTR Verification Queue */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">Subscription Payments &amp; Manual UPI Review Queue</h3>
                <button
                  type="button"
                  onClick={fetchPaymentSettings}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Refresh
                </button>
              </div>

              {!pgConfig?.transactions || pgConfig.transactions.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">No subscription transactions recorded yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="text-[11px] uppercase text-slate-400 border-b border-slate-800">
                      <tr>
                        <th className="py-2 pr-3">Order ID</th>
                        <th className="py-2 pr-3">User</th>
                        <th className="py-2 pr-3">Plan</th>
                        <th className="py-2 pr-3">Gateway</th>
                        <th className="py-2 pr-3">Amount</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2">Admin Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70 text-slate-300">
                      {pgConfig.transactions.map((tx: any) => (
                        <tr key={tx.id}>
                          <td className="py-2.5 pr-3 font-mono text-[11px] text-white">{tx.gateway_order_id}</td>
                          <td className="py-2.5 pr-3">{tx.user_email || tx.user_id}</td>
                          <td className="py-2.5 pr-3 uppercase font-bold text-indigo-300">{tx.plan_id}</td>
                          <td className="py-2.5 pr-3 uppercase">{tx.gateway}</td>
                          <td className="py-2.5 pr-3">₹{(Number(tx.amount_cents || 0) / 100).toFixed(2)}</td>
                          <td className="py-2.5 pr-3">
                            <span
                              className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                                tx.status === "completed"
                                  ? "bg-emerald-500/20 text-emerald-300"
                                  : tx.status === "rejected" || tx.status === "failed"
                                  ? "bg-rose-500/20 text-rose-300"
                                  : "bg-amber-500/20 text-amber-300"
                              }`}
                            >
                              {tx.status}
                            </span>
                          </td>
                          <td className="py-2.5">
                            {tx.status !== "completed" && tx.status !== "rejected" ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleAdminVerifyTx(tx.gateway_order_id, "verified")}
                                  className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-white"
                                >
                                  Verify &amp; Activate
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleAdminVerifyTx(tx.gateway_order_id, "rejected")}
                                  className="rounded-lg border border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/30 px-2.5 py-1 text-[11px] font-bold text-rose-300"
                                >
                                  Reject
                                </button>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-500">Finalized</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 7: SECURITY LOGS FILE VIEWER */}
        {activeTab === "security" && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Lock className="h-5 w-5 text-emerald-400" />
                  <span>Admin Security Audit Log File</span>
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Persistent rotating file (<code className="text-indigo-300">{securityLogsData?.log_file || "backend/data/logs/admin_security.log"}</code> &bull;{" "}
                  {((securityLogsData?.size_bytes || 0) / 1024).toFixed(1)} KB) logging admin actions and blocked auth/RBAC attempts.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={fetchSecurityLogs}
                  className="rounded-xl border border-slate-700 bg-slate-950 hover:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-white transition"
                >
                  {loadingSecurityLogs ? "Refreshing..." : "Refresh"}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadSecurityLog}
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white transition"
                >
                  Download .log File
                </button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-slate-400 uppercase text-[10px]">
                  <tr>
                    <th className="px-3 py-2.5">Timestamp (UTC)</th>
                    <th className="px-3 py-2.5">Event</th>
                    <th className="px-3 py-2.5">Actor</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">IP</th>
                    <th className="px-3 py-2.5">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-slate-300">
                  {(securityLogsData?.entries || []).length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                        No security log entries recorded yet.
                      </td>
                    </tr>
                  ) : (
                    (securityLogsData?.entries || []).map((entry: any, idx: number) => (
                      <tr key={idx} className="hover:bg-slate-900/60">
                        <td className="px-3 py-2 font-mono text-[11px] whitespace-nowrap text-slate-400">{entry.timestamp}</td>
                        <td className="px-3 py-2 font-semibold text-white whitespace-nowrap">{entry.event}</td>
                        <td className="px-3 py-2 text-indigo-300 whitespace-nowrap">{entry.actor}</td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            String(entry.status || "").startsWith("BLOCKED")
                              ? "bg-rose-500/20 text-rose-300"
                              : "bg-emerald-500/15 text-emerald-300"
                          }`}>
                            {entry.status}
                          </span>
                        </td>
                        <td className="px-3 py-2 font-mono text-[11px] text-slate-400">{entry.ip}</td>
                        <td className="px-3 py-2 text-slate-300 max-w-md truncate">{entry.details}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
