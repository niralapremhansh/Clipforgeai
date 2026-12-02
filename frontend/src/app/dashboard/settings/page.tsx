"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import DashboardLayout from "../../../components/DashboardLayout";
import { useAuth } from "../../../context/AuthContext";
import api from "../../../lib/api";
import { Settings as SettingsIcon, User, Globe, Shield, Save, Check, Activity, RefreshCw, AlertTriangle, XCircle, CheckCircle2, Crown, ArrowRight } from "lucide-react";

interface DoctorCheck {
  name: string;
  status: "ok" | "warn" | "fail";
  detail: string;
}

export default function SettingsPage() {
  const { user, refreshUser } = useAuth();
  const [fullName, setFullName] = useState(user?.full_name || "");
  const [languagePref, setLanguagePref] = useState(user?.language_pref || "en");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [doctorOverall, setDoctorOverall] = useState<"healthy" | "degraded" | null>(null);
  const [doctorChecks, setDoctorChecks] = useState<DoctorCheck[]>([]);
  const [doctorLoading, setDoctorLoading] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [subscription, setSubscription] = useState<any>(null);
  const [livePlans, setLivePlans] = useState<Record<string, any> | null>(null);

  useEffect(() => {
    if (user) {
      setFullName((prev) => prev || user.full_name || "");
      setLanguagePref((prev) => prev || user.language_pref || "en");
    }
  }, [user]);

  const handleDeleteAccount = async () => {
    if (!confirm("Permanently delete your account, all videos, clips, and connected social channels? This cannot be undone.")) {
      return;
    }
    setDeletingAccount(true);
    try {
      await api.delete("/auth/me");
      if (typeof window !== "undefined") {
        localStorage.removeItem("clipforge_token");
        localStorage.removeItem("clipforge_user");
        window.location.href = "/";
      }
    } catch (err: any) {
      alert(err?.response?.data?.detail || "Failed to delete account.");
      setDeletingAccount(false);
    }
  };

  const runDoctor = async () => {
    setDoctorLoading(true);
    try {
      const res = await api.get("/system/doctor");
      setDoctorOverall(res.data?.overall || null);
      setDoctorChecks(res.data?.checks || []);
    } catch {
      setDoctorOverall("degraded");
    } finally {
      setDoctorLoading(false);
    }
  };

  useEffect(() => {
    runDoctor();
    api.get("/payments/subscription").then((res) => setSubscription(res.data)).catch(() => {});
    api.get("/payments/plans").then((res) => { if (res.data?.plans) setLivePlans(res.data.plans); }).catch(() => {});
  }, []);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      await api.put("/auth/me", {
        full_name: fullName,
        language_pref: languagePref
      });
      await refreshUser();
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      alert("Failed to update profile settings");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-2xl">
        <div className="border-b border-slate-800 pb-5">
          <h1 className="text-2xl font-extrabold text-white sm:text-3xl tracking-tight">
            Account & Studio Settings
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Manage your personal profile, studio language preferences, and security limits.
          </p>
        </div>

        <form onSubmit={handleUpdate} className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-5">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Email Address (Read-only)</label>
            <input
              type="email"
              disabled
              value={user?.email || ""}
              className="w-full rounded-xl border border-slate-800 bg-slate-950 p-2.5 text-xs text-slate-500 cursor-not-allowed"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-xs text-white outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Primary Language Preference</label>
            <select
              value={languagePref}
              onChange={(e) => setLanguagePref(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-xs text-white outline-none focus:border-indigo-500"
            >
              <option value="en">English (Universal)</option>
              <option value="hi">Hindi (हिंदी)</option>
              <option value="hinglish">Hinglish (Code-mixed)</option>
            </select>
          </div>

          <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
            <span>Role: <strong className="text-white capitalize">{user?.role}</strong></span>
            <span>Allocated Storage: <strong className="text-white">{user?.storage_limit_mb} MB</strong></span>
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
                <span>Profile Updated!</span>
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                <span>Save Profile Changes</span>
              </>
            )}
          </button>
        </form>

        {/* Subscription & Monthly Plan Upgrade */}
        <div className="rounded-2xl border border-indigo-500/30 bg-slate-900/70 p-6 space-y-4 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div className="flex items-center gap-2.5">
              <Crown className="h-5 w-5 text-amber-400" />
              <div>
                <h2 className="text-base font-bold text-white">Subscription &amp; Monthly Plan</h2>
                <p className="text-xs text-slate-400">
                  Current Plan: <strong className="text-indigo-300">{subscription?.tier || "Free Forever"}</strong>
                </p>
              </div>
            </div>
            <Link
              href="/pricing?plan=pro&billing=monthly"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-pink-600 hover:from-indigo-500 hover:to-pink-500 px-4 py-2 text-xs font-bold text-white shadow transition self-start sm:self-auto"
            >
              <span>Upgrade Monthly</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white">Pro Creator (Monthly)</span>
                <span className="font-extrabold text-indigo-400">
                  ₹{Math.round((livePlans?.pro?.amount_inr ?? 49900) / 100)} / mo
                </span>
              </div>
              <p className="text-slate-400">
                {livePlans?.pro?.minutes ?? 500} min/mo processing &bull; {Math.round(((livePlans?.pro?.storage_mb ?? 10000) / 1024) * 10) / 10} GB storage &bull; Auto-publishing
              </p>
              <Link
                href="/pricing?plan=pro&billing=monthly"
                className="inline-flex items-center gap-1 text-indigo-400 font-semibold hover:underline"
              >
                Choose Pro Monthly <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white">Agency Studio (Monthly)</span>
                <span className="font-extrabold text-pink-400">
                  ₹{Math.round((livePlans?.agency?.amount_inr ?? 149900) / 100).toLocaleString("en-IN")} / mo
                </span>
              </div>
              <p className="text-slate-400">
                {livePlans?.agency?.minutes ?? 2000} min/mo processing &bull; {Math.round(((livePlans?.agency?.storage_mb ?? 50000) / 1024) * 10) / 10} GB storage &bull; Priority rendering
              </p>
              <Link
                href="/pricing?plan=agency&billing=monthly"
                className="inline-flex items-center gap-1 text-pink-400 font-semibold hover:underline"
              >
                Choose Agency Monthly <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </div>
        </div>

        {/* System Health & Doctor Diagnostics (from Operator Clipper) */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-5 shadow-xl">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Activity className="h-5 w-5 text-emerald-400" />
              <div>
                <h2 className="text-base font-bold text-white">System Health &amp; Doctor</h2>
                <p className="text-xs text-slate-400">
                  Live diagnostics for FFmpeg, yt-dlp, Whisper, database, disk space, and social APIs.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {doctorOverall && (
                <span
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider border ${
                    doctorOverall === "healthy"
                      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                      : "bg-amber-500/15 text-amber-300 border-amber-500/30"
                  }`}
                >
                  {doctorOverall}
                </span>
              )}
              <button
                type="button"
                onClick={runDoctor}
                disabled={doctorLoading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${doctorLoading ? "animate-spin" : ""}`} />
                Re-check
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {doctorChecks.map((chk) => {
              const Icon =
                chk.status === "ok" ? CheckCircle2 : chk.status === "warn" ? AlertTriangle : XCircle;
              const color =
                chk.status === "ok"
                  ? "text-emerald-400 border-emerald-500/20 bg-emerald-500/5"
                  : chk.status === "warn"
                  ? "text-amber-400 border-amber-500/20 bg-amber-500/5"
                  : "text-red-400 border-red-500/20 bg-red-500/5";
              return (
                <div
                  key={chk.name}
                  className={`rounded-xl border p-3.5 flex items-start gap-2.5 ${color}`}
                >
                  <Icon className="h-4 w-4 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white uppercase tracking-wide">
                      {chk.name.replace(/_/g, " ")}
                    </div>
                    <div className="text-[11px] text-slate-300 mt-0.5 break-words">{chk.detail}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Danger Zone: Account & Data Deletion (GDPR / DPDP Compliance) */}
        <div className="rounded-2xl border border-rose-500/30 bg-rose-950/15 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-rose-300">Danger Zone &mdash; Delete Account &amp; Data</h2>
            <p className="text-xs text-slate-400 mt-1">
              Permanently remove your profile, uploaded videos, rendered clips, and connected social channels.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDeleteAccount}
            disabled={deletingAccount}
            className="shrink-0 rounded-xl border border-rose-500/40 bg-rose-600/20 hover:bg-rose-600/35 px-4 py-2 text-xs font-bold text-rose-200 transition disabled:opacity-50"
          >
            {deletingAccount ? "Deleting..." : "Delete Account"}
          </button>
        </div>
      </div>
    </DashboardLayout>
  );
}
