"use client";

import React, { useEffect, useState } from "react";
import DashboardLayout from "../../../components/DashboardLayout";
import api from "../../../lib/api";
import {
  Calendar as CalendarIcon,
  Clock,
  Share2,
  CheckCircle2,
  AlertCircle,
  Play,
  RotateCcw,
  Trash2,
  ExternalLink
} from "lucide-react";

export default function ContentCalendarPage() {
  const [posts, setPosts] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  const loadCalendar = async () => {
    try {
      setLoading(true);
      let url = "/social/calendar";
      if (statusFilter !== "all") url += `?status_filter=${statusFilter}`;
      const res = await api.get(url);
      setPosts(res.data || []);
    } catch (e) {
      console.error("Failed to load calendar", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCalendar();
    const interval = setInterval(() => {
      loadCalendar();
    }, 10000);
    return () => clearInterval(interval);
  }, [statusFilter]);

  const handlePublishNow = async (postId: string) => {
    try {
      await api.post(`/social/posts/${postId}/publish-now`);
      alert("Immediate publishing triggered! Refreshing status in background.");
      loadCalendar();
    } catch (e) {
      alert("Failed to trigger publishing.");
    }
  };

  const handleCancelPost = async (postId: string) => {
    if (!window.confirm("Cancel this scheduled post?")) return;
    try {
      await api.delete(`/social/posts/${postId}`);
      setPosts(posts.filter(p => p.id !== postId));
    } catch (e) {
      alert("Failed to cancel post.");
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <h1 className="text-2xl font-extrabold text-white sm:text-3xl tracking-tight">
              Content Calendar & Persistent Scheduler
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Durable queue that publishes your shorts automatically on timetable—even when your browser is closed.
            </p>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center rounded-xl border border-slate-800 bg-slate-900 p-1 text-xs">
            {["all", "scheduled", "published", "failed"].map((f) => (
              <button
                key={f}
                onClick={() => setStatusFilter(f)}
                className={`px-3 py-1.5 rounded-lg font-medium capitalize transition ${
                  statusFilter === f
                    ? "bg-indigo-600 text-white font-semibold"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="py-20 text-center text-slate-400 text-xs">Loading publishing queue...</div>
        ) : posts.length === 0 ? (
          <div className="py-20 text-center rounded-3xl border border-dashed border-slate-800 p-12 space-y-3 bg-slate-900/30">
            <CalendarIcon className="h-10 w-10 text-slate-600 mx-auto" />
            <h3 className="text-base font-bold text-white">No Scheduled Posts</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Render a clip in the Clip Editor and click &quot;Schedule to YouTube&quot; to queue posts.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {posts.map((post) => {
              const isPublished = post.status === "published";
              const isFailed = post.status === "failed";
              const isScheduled = post.status === "scheduled" || post.status === "publishing";

              return (
                <div
                  key={post.id}
                  className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-slate-700 transition"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        isPublished
                          ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                          : isFailed
                          ? "bg-red-500/10 text-red-400 border border-red-500/30"
                          : "bg-indigo-500/10 text-indigo-400 border border-indigo-500/30 animate-pulse"
                      }`}>
                        {post.status}
                      </span>
                      <span className="text-xs text-slate-400 capitalize">&bull; {post.platform}</span>
                    </div>

                    <h3 className="text-sm font-bold text-white">{post.title}</h3>

                    <div className="flex items-center gap-3 text-[11px] text-slate-400">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3 text-indigo-400" />
                        <span>Scheduled: {new Date(
                          post.scheduled_time?.includes("T") || post.scheduled_time?.endsWith("Z")
                            ? post.scheduled_time
                            : post.scheduled_time?.replace(" ", "T") + "Z"
                        ).toLocaleString()}</span>
                      </span>
                      {post.clip_title && (
                        <span>&bull; Clip: {post.clip_title}</span>
                      )}
                    </div>

                    {isFailed && post.last_error && (
                      <p className="text-[11px] text-red-400 bg-red-500/10 p-2 rounded border border-red-500/20">
                        Error: {post.last_error}
                      </p>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    {isPublished && post.platform_url && (
                      <a
                        href={post.platform_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600/20 border border-emerald-500/30 text-emerald-300 text-xs font-semibold hover:bg-emerald-600/30"
                      >
                        <span>View on YouTube</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}

                    {isScheduled && (
                      <button
                        onClick={() => handlePublishNow(post.id)}
                        className="px-3 py-1.5 rounded-lg bg-indigo-600 text-xs font-semibold text-white hover:bg-indigo-500 transition"
                      >
                        Publish Now
                      </button>
                    )}

                    {isFailed && (
                      <button
                        onClick={() => handlePublishNow(post.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 text-xs font-semibold text-white hover:bg-amber-500 transition"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Retry</span>
                      </button>
                    )}

                    <button
                      onClick={() => handleCancelPost(post.id)}
                      title="Cancel post"
                      className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-slate-800 transition"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
