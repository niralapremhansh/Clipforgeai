"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import DashboardLayout from "../../../components/DashboardLayout";
import { useAuth } from "../../../context/AuthContext";
import api from "../../../lib/api";
import {
  FileVideo,
  Search,
  UploadCloud,
  Play,
  Trash2,
  Clock,
  Layers,
  Sparkles,
  AlertCircle
} from "lucide-react";

export default function ProjectsLibraryPage() {
  const { token } = useAuth();
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const loadProjects = async () => {
    if (!token) return;
    try {
      setLoading(true);
      let url = "/projects?limit=50";
      if (search.trim()) url += `&search=${encodeURIComponent(search.trim())}`;
      if (statusFilter !== "all") url += `&status_filter=${statusFilter}`;

      const res = await api.get(url);
      setProjects(res.data.items || []);
    } catch (e: any) {
      if (e?.response?.status !== 401) {
        console.error("Failed to load projects", e);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      loadProjects();
    }
  }, [statusFilter, token]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadProjects();
  };

  const handleDelete = async (projectId: string, title: string) => {
    if (!window.confirm(`Are you sure you want to delete project "${title}"? This will delete all its clips and video files permanently.`)) {
      return;
    }
    try {
      await api.delete(`/projects/${projectId}`);
      setProjects(projects.filter((p) => p.id !== projectId));
    } catch (e) {
      alert("Failed to delete project");
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-white sm:text-3xl tracking-tight">
              Projects Library
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Manage your long-form video library and access AI-generated highlights.
            </p>
          </div>

          <Link
            href="/dashboard/upload"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-pink-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md hover:from-indigo-500 hover:to-pink-500 transition"
          >
            <UploadCloud className="h-4 w-4" />
            <span>Upload New Video</span>
          </Link>
        </div>

        {/* Filter and Search Controls */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <form onSubmit={handleSearchSubmit} className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects..."
              className="w-full rounded-xl border border-slate-800 bg-slate-900 pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none"
            />
          </form>

          {/* Status Tabs */}
          <div className="flex items-center rounded-xl border border-slate-800 bg-slate-900 p-1 text-xs">
            {["all", "uploaded", "transcribing", "ready"].map((tab) => (
              <button
                key={tab}
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 rounded-lg font-medium capitalize transition ${
                  statusFilter === tab
                    ? "bg-indigo-600 text-white font-semibold"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* Projects Grid */}
        {loading ? (
          <div className="py-20 text-center text-slate-400 text-sm">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent mx-auto mb-2" />
            Loading projects...
          </div>
        ) : projects.length === 0 ? (
          <div className="py-20 text-center rounded-3xl border border-dashed border-slate-800 p-12 space-y-4">
            <FileVideo className="h-12 w-12 text-slate-600 mx-auto" />
            <h3 className="text-base font-bold text-white">No projects found</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Get started by uploading your first long-form video to let AI extract viral shorts.
            </p>
            <Link
              href="/dashboard/upload"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-500"
            >
              <UploadCloud className="h-4 w-4" />
              <span>Upload Video</span>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {projects.map((p) => (
              <div
                key={p.id}
                className="group rounded-2xl border border-slate-800 bg-slate-900/70 p-5 flex flex-col justify-between space-y-4 hover:border-indigo-500/40 hover:bg-slate-900 transition"
              >
                <div className="space-y-3">
                  {/* Top Bar */}
                  <div className="flex items-center justify-between">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider ${
                      p.status === "ready"
                        ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                        : p.status === "transcribing"
                        ? "bg-indigo-500/10 text-indigo-400 border border-indigo-500/30 animate-pulse"
                        : "bg-slate-800 text-slate-400"
                    }`}>
                      {p.status}
                    </span>

                    <button
                      onClick={() => handleDelete(p.id, p.title)}
                      title="Delete Project"
                      className="text-slate-500 hover:text-red-400 transition p-1"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Title & Description */}
                  <Link href={`/dashboard/projects/${p.id}`} className="block group-hover:text-indigo-400 transition">
                    <h3 className="text-sm font-bold text-white truncate group-hover:text-indigo-300">
                      {p.title}
                    </h3>
                    <p className="text-xs text-slate-400 line-clamp-2 mt-1">
                      {p.description || p.original_filename}
                    </p>
                  </Link>

                  {/* Technical Specs */}
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800 text-[11px] text-slate-400">
                    <span className="flex items-center gap-1.5 truncate">
                      <Clock className="h-3.5 w-3.5 text-indigo-400" />
                      {p.duration_seconds ? `${Math.round(p.duration_seconds)}s duration` : "-"}
                    </span>
                    <span className="flex items-center gap-1.5 truncate">
                      <Layers className="h-3.5 w-3.5 text-pink-400" />
                      {p.clips_count || 0} clips detected
                    </span>
                  </div>
                </div>

                {/* Bottom CTA */}
                <Link
                  href={`/dashboard/projects/${p.id}`}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-800 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-600 transition"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Open Studio</span>
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
