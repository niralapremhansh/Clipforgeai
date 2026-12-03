"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import DashboardLayout from "../../components/DashboardLayout";
import { useAuth } from "../../context/AuthContext";
import api from "../../lib/api";
import {
  Sparkles,
  UploadCloud,
  FileVideo,
  Scissors,
  Layers,
  Calendar,
  Share2,
  TrendingUp,
  Clock,
  ArrowRight,
  Play,
  CheckCircle2,
  AlertCircle
} from "lucide-react";

export default function DashboardOverviewPage() {
  const { user, token } = useAuth();
  const [analytics, setAnalytics] = useState<any>(null);
  const [recentProjects, setRecentProjects] = useState<any[]>([]);
  const [subscription, setSubscription] = useState<any>(null);
  const [storageObjects, setStorageObjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      if (!token) return;
      try {
        const [statsRes, projRes, subRes, objRes] = await Promise.all([
          api.get("/analytics/overview"),
          api.get("/projects?limit=5"),
          api.get("/payments/subscription").catch(() => ({ data: null })),
          api.get("/storage/objects").catch(() => ({ data: { objects: [] } })),
        ]);
        setAnalytics(statsRes.data);
        setRecentProjects(projRes.data.items || []);
        setSubscription(subRes.data);
        setStorageObjects(objRes.data?.objects || []);
      } catch (e: any) {
        if (e?.response?.status !== 401) {
          console.error("Failed to load dashboard data", e);
        }
      } finally {
        setLoading(false);
      }
    }
    if (token) {
      loadData();
    }
  }, [token]);

  return (
    <DashboardLayout>
      <div className="space-y-8">
        {/* Welcome Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-white sm:text-3xl tracking-tight">
              Welcome back, {user?.full_name}! 👋
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Transform your horizontal videos into high-converting vertical shorts in seconds.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/dashboard/upload"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-pink-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 hover:from-indigo-500 hover:to-pink-500 transition"
            >
              <UploadCloud className="h-4 w-4" />
              <span>Upload Video</span>
            </Link>
          </div>
        </div>

        {/* Subscription, Daily/Monthly Quotas & Storage Retention */}
        {subscription?.usage && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
                    Current Plan: {subscription.tier}
                  </span>
                  <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-bold text-emerald-300 uppercase">
                    {subscription.subscription_status || "active"}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Daily reset at 00:00 IST &bull; Concurrency: {subscription.usage.active_jobs_count ?? 0}/{subscription.usage.concurrency_limit ?? 1} active jobs &bull; Retention: {subscription.usage.retention_days ?? 1} day(s)
                </p>
              </div>
              {(subscription.plan_id === "free" || subscription.subscription_status !== "active") && (
                <Link
                  href="/pricing"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-500/15 px-3.5 py-2 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25 transition"
                >
                  <span>Upgrade Plan</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                <div className="text-slate-400">Daily Processing</div>
                <div className="mt-1 text-lg font-bold text-white">
                  {subscription.usage.daily_minutes_used} / {subscription.usage.is_unlimited ? "∞" : `${subscription.usage.daily_minutes_limit} min`}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Remaining today: {subscription.usage.is_unlimited ? "Unlimited" : `${subscription.usage.daily_minutes_remaining} min`}
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                <div className="text-slate-400">Monthly Processing</div>
                <div className="mt-1 text-lg font-bold text-white">
                  {subscription.usage.monthly_minutes_used} / {subscription.usage.is_unlimited ? "∞" : `${subscription.usage.monthly_minutes_limit} min`}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Remaining cycle: {subscription.usage.is_unlimited ? "Unlimited" : `${subscription.usage.monthly_minutes_remaining} min`}
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                <div className="text-slate-400">Cloud Storage &amp; Expiration</div>
                <div className="mt-1 text-lg font-bold text-white">
                  {subscription.usage.storage_mb_used} / {subscription.usage.is_unlimited ? "∞" : `${subscription.usage.storage_limit_mb} MB`}
                </div>
                <div className="text-[11px] text-amber-300/90 mt-0.5">
                  {storageObjects.length > 0 && storageObjects[0].expires_at
                    ? `Next expiry: ${new Date(storageObjects[0].expires_at).toLocaleDateString()}`
                    : `Auto-expires after ${subscription.usage.retention_days ?? 1} day(s)`}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Analytics Top Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-3">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-xs font-semibold uppercase tracking-wider">Total Projects</span>
              <FileVideo className="h-5 w-5 text-indigo-400" />
            </div>
            <p className="text-3xl font-extrabold text-white">
              {loading ? "-" : analytics?.total_projects || 0}
            </p>
            <p className="text-[11px] text-slate-400">Horizontal source videos uploaded</p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-3">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-xs font-semibold uppercase tracking-wider">Highlights Detected</span>
              <Scissors className="h-5 w-5 text-pink-400" />
            </div>
            <p className="text-3xl font-extrabold text-white">
              {loading ? "-" : analytics?.total_clips || 0}
            </p>
            <p className="text-[11px] text-slate-400">AI-detected candidate viral segments</p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-3">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-xs font-semibold uppercase tracking-wider">Ready Shorts</span>
              <Layers className="h-5 w-5 text-emerald-400" />
            </div>
            <p className="text-3xl font-extrabold text-white">
              {loading ? "-" : analytics?.ready_clips || 0}
            </p>
            <p className="text-[11px] text-slate-400">Rendered 9:16 vertical MP4 clips</p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-3">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-xs font-semibold uppercase tracking-wider">Scheduled Posts</span>
              <Calendar className="h-5 w-5 text-amber-400" />
            </div>
            <p className="text-3xl font-extrabold text-white">
              {loading ? "-" : analytics?.scheduled_posts || 0}
            </p>
            <p className="text-[11px] text-slate-400">Queued for automated publishing</p>
          </div>
        </div>

        {/* Quick Action Tiles */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Link
            href="/dashboard/upload"
            className="group rounded-2xl border border-slate-800 bg-slate-900/50 p-5 flex items-center justify-between hover:border-indigo-500/50 hover:bg-slate-900 transition"
          >
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-indigo-600/20 text-indigo-400 flex items-center justify-center group-hover:scale-105 transition">
                <UploadCloud className="h-5 w-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">Upload New Video</h4>
                <p className="text-xs text-slate-400">Drag & drop MP4 or MOV file</p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-indigo-400 transition" />
          </Link>

          <Link
            href="/dashboard/calendar"
            className="group rounded-2xl border border-slate-800 bg-slate-900/50 p-5 flex items-center justify-between hover:border-pink-500/50 hover:bg-slate-900 transition"
          >
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-pink-600/20 text-pink-400 flex items-center justify-center group-hover:scale-105 transition">
                <Calendar className="h-5 w-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">Content Calendar</h4>
                <p className="text-xs text-slate-400">View & schedule upcoming posts</p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-pink-400 transition" />
          </Link>

          <Link
            href="/dashboard/social"
            className="group rounded-2xl border border-slate-800 bg-slate-900/50 p-5 flex items-center justify-between hover:border-amber-500/50 hover:bg-slate-900 transition"
          >
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-amber-600/20 text-amber-400 flex items-center justify-center group-hover:scale-105 transition">
                <Share2 className="h-5 w-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">Social Channels</h4>
                <p className="text-xs text-slate-400">Connect YouTube via OAuth</p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-amber-400 transition" />
          </Link>
        </div>

        {/* Recent Projects & Top Clips Section */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left: Recent Projects */}
          <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <FileVideo className="h-4 w-4 text-indigo-400" />
                <span>Recent Projects</span>
              </h3>
              <Link href="/dashboard/projects" className="text-xs font-semibold text-indigo-400 hover:text-indigo-300">
                View All &rarr;
              </Link>
            </div>

            {loading ? (
              <div className="py-12 text-center text-slate-500 text-xs">Loading projects...</div>
            ) : recentProjects.length === 0 ? (
              <div className="py-12 text-center rounded-xl border border-dashed border-slate-800 p-8 space-y-3">
                <FileVideo className="h-8 w-8 text-slate-600 mx-auto" />
                <p className="text-sm font-medium text-slate-400">No projects uploaded yet</p>
                <Link
                  href="/dashboard/upload"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-400 hover:text-indigo-300"
                >
                  Upload your first video &rarr;
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {recentProjects.map((p) => (
                  <Link
                    key={p.id}
                    href={`/dashboard/projects/${p.id}`}
                    className="flex items-center justify-between gap-2 min-w-0 rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5 hover:border-indigo-500/40 hover:bg-slate-950 transition"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="h-9 w-9 shrink-0 rounded-lg bg-indigo-950 border border-indigo-800/50 flex items-center justify-center text-indigo-400">
                        <Play className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h4 className="text-xs font-bold text-white truncate">{p.title}</h4>
                        <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                          <span>{p.duration_seconds ? `${Math.round(p.duration_seconds)}s` : "-"}</span>
                          <span>&bull;</span>
                          <span>{p.clips_count || 0} clips</span>
                        </div>
                      </div>
                    </div>

                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider ${
                      p.status === "ready"
                        ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                        : p.status === "transcribing"
                        ? "bg-indigo-500/10 text-indigo-400 border border-indigo-500/30 animate-pulse"
                        : "bg-slate-800 text-slate-400"
                    }`}>
                      {p.status}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Right: Top Viral Clips Highlight */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-pink-400" />
              <span>Top Viral Highlights</span>
            </h3>

            {loading ? (
              <div className="py-12 text-center text-slate-500 text-xs">Loading highlights...</div>
            ) : !analytics?.top_clips || analytics.top_clips.length === 0 ? (
              <div className="py-12 text-center rounded-xl border border-dashed border-slate-800 p-8 space-y-2">
                <Scissors className="h-8 w-8 text-slate-600 mx-auto" />
                <p className="text-xs text-slate-400">No clips generated yet.</p>
                <p className="text-[11px] text-slate-500">Upload a video to let AI extract viral moments.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {analytics.top_clips.map((c: any) => (
                  <Link
                    key={c.id}
                    href={`/dashboard/editor/${c.id}`}
                    className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-950/60 p-3 hover:border-pink-500/40 hover:bg-slate-950 transition"
                  >
                    <div className="space-y-0.5 truncate pr-2">
                      <p className="text-xs font-semibold text-white truncate">{c.title}</p>
                      <p className="text-[11px] text-slate-400">{Math.round(c.duration)}s &bull; {c.aspect_ratio}</p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 px-2 py-1 rounded-lg bg-pink-500/10 border border-pink-500/30 text-pink-400 text-xs font-bold">
                      <Sparkles className="h-3 w-3" />
                      <span>{c.viral_score}</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
