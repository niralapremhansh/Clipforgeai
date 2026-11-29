"use client";

import React, { useEffect, useState } from "react";
import DashboardLayout from "../../../components/DashboardLayout";
import api from "../../../lib/api";
import {
  BarChart3,
  TrendingUp,
  Download,
  Scissors,
  CheckCircle2,
  Calendar,
  Layers,
  ArrowRight
} from "lucide-react";

export default function AnalyticsDashboardPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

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

  return (
    <DashboardLayout>
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <h1 className="text-2xl font-extrabold text-white sm:text-3xl tracking-tight">
              Creator Analytics & Performance
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Track video repurposing efficiency, estimated viral potential distributions, and publishing velocity.
            </p>
          </div>

          <a
            href="/api/analytics/export"
            download
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-700 transition"
          >
            <Download className="h-4 w-4" />
            <span>Export CSV Report</span>
          </a>
        </div>

        {/* Top KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-2">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Average Viral Score</span>
            <p className="text-3xl font-extrabold text-indigo-400">{loading ? "-" : data?.average_viral_score || 0}</p>
            <p className="text-[11px] text-slate-400">Across all AI candidate highlights</p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-2">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Clips Extracted</span>
            <p className="text-3xl font-extrabold text-pink-400">{loading ? "-" : data?.total_clips || 0}</p>
            <p className="text-[11px] text-slate-400">Repurposed short segments</p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-2">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Rendered Videos</span>
            <p className="text-3xl font-extrabold text-emerald-400">{loading ? "-" : data?.ready_clips || 0}</p>
            <p className="text-[11px] text-slate-400">Completed 9:16 vertical MP4s</p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-2">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Published Posts</span>
            <p className="text-3xl font-extrabold text-amber-400">{loading ? "-" : data?.published_posts || 0}</p>
            <p className="text-[11px] text-slate-400">Sent to YouTube Shorts</p>
          </div>
        </div>

        {/* Score Distribution & Top Highlights */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left: Score Distribution Chart */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-5">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-indigo-400" />
              <span>Viral Score Distribution</span>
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
                        <span>Score {range}</span>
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
