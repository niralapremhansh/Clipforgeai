"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import DashboardLayout from "../../../components/DashboardLayout";
import api from "../../../lib/api";
import {
  BarChart3,
  TrendingUp,
  Download,
  Clock,
  Sparkles,
  FileText,
  ArrowRight,
  CheckCircle2
} from "lucide-react";

export default function AnalyticsDashboardPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [downloadingCsv, setDownloadingCsv] = useState(false);
  const [downloadMsg, setDownloadMsg] = useState<string | null>(null);

  useEffect(() => {
    async function loadStats() {
      try {
        const res = await api.get("/analytics/overview");
        setData(res.data);
      } catch (e) {
        console.error("Failed to load analytics", e);
      } finally {
        setLoading(false);
      }
    }
    loadStats();
  }, []);

  const handleDownloadCsv = async () => {
    setDownloadingCsv(true);
    setDownloadMsg(null);
    try {
      const res = await api.get("/analytics/export", { responseType: "blob" });
      const blob = new Blob([res.data], { type: "text/csv;charset=utf-8;" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "clipforge_analytics_report.csv";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      setDownloadMsg("CSV report downloaded!");
      setTimeout(() => setDownloadMsg(null), 3000);
    } catch (err: any) {
      alert(err?.response?.data?.detail || "Could not download analytics CSV. Please try again.");
    } finally {
      setDownloadingCsv(false);
    }
  };

  const handleDownloadSummaryTxt = () => {
    if (!data) return;
    const lines = [
      "CLIPFORGE AI - BEGINNER-FRIENDLY ANALYTICS REPORT",
      "================================================",
      `Generated: ${new Date().toLocaleString()}`,
      "",
      "1. QUICK OVERVIEW",
      `- Source Videos Uploaded : ${data.total_projects ?? 0}`,
      `- Short Clips Created    : ${data.total_clips ?? 0}`,
      `- Ready-to-Post MP4s     : ${data.ready_clips ?? 0}`,
      `- Published Posts        : ${data.published_posts ?? 0}`,
      `- Scheduled Posts        : ${data.scheduled_posts ?? 0}`,
      `- Average Viral Score    : ${data.average_viral_score ?? 0} / 100`,
      `- Est. Editing Time Saved: ${data.hours_saved ?? 0} hours`,
      "",
      "2. NEXT STEP RECOMMENDATION",
      `${data.beginner_tip || "Keep creating short clips consistently!"}`,
      "",
      "3. CLIP SCORE BREAKDOWN",
      ...Object.entries(data.score_distribution || {}).map(([k, v]) => `- Score ${k}: ${v} clips`),
      "",
      "4. TOP CLIPS",
      ...(data.top_clips || []).map(
        (c: any, idx: number) => `${idx + 1}. ${c.title} | Score: ${c.viral_score}/100 | ${Math.round(c.duration || 0)}s | Status: ${c.status}`
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "clipforge_beginner_summary.txt";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  };

  const scoreLabels: Record<string, string> = {
    "90-100": "Viral Hit (90-100) — Post First!",
    "80-89": "Strong Clip (80-89) — Great Hook",
    "70-79": "Good Potential (70-79) — Add Captions",
    "Below 70": "Needs Stronger Hook (<70) — Trim Intro",
  };

  return (
    <DashboardLayout>
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <h1 className="text-2xl font-extrabold text-white sm:text-3xl tracking-tight">
              Creator Analytics &amp; Easy Report
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Simple breakdown of how your clips are performing, how much editing time you saved, and what to post next.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {downloadMsg && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {downloadMsg}
              </span>
            )}
            <button
              type="button"
              onClick={handleDownloadSummaryTxt}
              disabled={loading || !data}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition disabled:opacity-50 cursor-pointer"
            >
              <FileText className="h-4 w-4 text-indigo-400" />
              <span>Summary Report (.TXT)</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              disabled={downloadingCsv || loading}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2.5 text-xs font-bold text-white shadow transition disabled:opacity-50 cursor-pointer"
            >
              <Download className={`h-4 w-4 ${downloadingCsv ? "animate-bounce" : ""}`} />
              <span>{downloadingCsv ? "Downloading..." : "Download Excel / CSV"}</span>
            </button>
          </div>
        </div>

        {/* Beginner-Friendly Coach Summary Card */}
        <div className="rounded-2xl border border-indigo-500/30 bg-gradient-to-r from-indigo-950/60 via-slate-900 to-pink-950/40 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-300">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Beginner&apos;s Next Step</span>
            </div>
            <p className="text-sm font-medium text-white">
              {loading ? "Analyzing your clips..." : data?.beginner_tip}
            </p>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <div className="rounded-xl border border-slate-700/80 bg-slate-950/70 px-4 py-2.5 text-center">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center justify-center gap-1">
                <Clock className="h-3 w-3 text-emerald-400" />
                Time Saved
              </div>
              <div className="text-lg font-extrabold text-emerald-400">
                {loading ? "-" : `${data?.hours_saved ?? 0} hrs`}
              </div>
            </div>
            <Link
              href="/dashboard/studio"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-4 py-2.5 text-xs font-bold text-white transition"
            >
              <span>Open Clip Studio</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Top KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-2">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Average Viral Score</span>
            <p className="text-3xl font-extrabold text-indigo-400">{loading ? "-" : `${data?.average_viral_score || 0}/100`}</p>
            <p className="text-[11px] text-slate-400">80+ means strong hook &amp; retention</p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-2">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Short Clips Made</span>
            <p className="text-3xl font-extrabold text-pink-400">{loading ? "-" : data?.total_clips || 0}</p>
            <p className="text-[11px] text-slate-400">From {loading ? "-" : data?.total_projects || 0} uploaded videos</p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-2">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Ready To Post</span>
            <p className="text-3xl font-extrabold text-emerald-400">{loading ? "-" : data?.ready_clips || 0}</p>
            <p className="text-[11px] text-slate-400">Finished MP4 clips with watermark</p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-2">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Published / Queued</span>
            <p className="text-3xl font-extrabold text-amber-400">
              {loading ? "-" : `${data?.published_posts || 0} / ${data?.scheduled_posts || 0}`}
            </p>
            <p className="text-[11px] text-slate-400">Posted vs waiting in schedule</p>
          </div>
        </div>

        {/* Score Distribution & Top Highlights */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left: Score Distribution Chart */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-5">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-indigo-400" />
              <span>Clip Quality Breakdown</span>
            </h3>

            {loading ? (
              <div className="py-12 text-center text-xs text-slate-500">Loading distribution...</div>
            ) : (
              <div className="space-y-4 pt-2">
                {Object.entries(data?.score_distribution || {}).map(([range, count]: [string, any]) => {
                  const maxCount = Math.max(1, ...Object.values(data?.score_distribution || {}).map((v: any) => Number(v)));
                  const pct = Math.round((count / maxCount) * 100);
                  return (
                    <div key={range} className="space-y-1">
                      <div className="flex justify-between text-xs font-medium text-slate-300">
                        <span>{scoreLabels[range] || `Score ${range}`}</span>
                        <span className="font-bold text-indigo-400">{count} clips</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-indigo-500 to-pink-500 rounded-full transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Top Performing Clips */}
          <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-pink-400" />
              <span>Highest Potential Highlights</span>
            </h3>

            {loading ? (
              <div className="py-12 text-center text-xs text-slate-500">Loading top clips...</div>
            ) : !data?.top_clips || data.top_clips.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                No clips available yet.
              </div>
            ) : (
              <div className="space-y-3">
                {data.top_clips.map((clip: any) => (
                  <div
                    key={clip.id}
                    className="flex items-center justify-between p-3.5 rounded-xl border border-slate-800 bg-slate-950/60"
                  >
                    <div>
                      <p className="text-xs font-bold text-white truncate max-w-sm">{clip.title}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {Math.round(clip.duration)}s &bull; Aspect: {clip.aspect_ratio} &bull; Status: {clip.status}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="px-2.5 py-1 rounded-lg bg-pink-500/10 border border-pink-500/30 text-pink-400 font-extrabold text-xs">
                        {clip.viral_score}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
