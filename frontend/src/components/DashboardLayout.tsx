"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "../context/AuthContext";
import api from "../lib/api";
import { ADMIN_PANEL_PATH } from "../lib/adminRoute";
import LiveChatWidget from "./LiveChatWidget";
import {
  Sparkles,
  LayoutDashboard,
  FileVideo,
  Film,
  Scissors,
  UploadCloud,
  Layers,
  Calendar,
  Share2,
  BarChart3,
  Palette,
  ShieldAlert,
  Settings,
  LogOut,
  Menu,
  X,
  Clock,
  HardDrive,
  Flame,
  Crown
} from "lucide-react";

interface UsageStats {
  storage_mb_used: number;
  storage_limit_mb: number;
  storage_percentage: number;
  minutes_processed: number;
  minutes_limit: number;
  minutes_percentage: number;
  clips_exported: number;
  is_unlimited?: boolean;
  subscription_tier?: string;
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, token, isLoading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [usage, setUsage] = useState<UsageStats | null>(null);

  useEffect(() => {
    if (!isLoading && !token) {
      router.push("/login");
    }
  }, [isLoading, token, router]);

  useEffect(() => {
    if (!token) return;
    let active = true;

    const fetchUsage = () => {
      api.get("/auth/usage")
        .then((res) => {
          if (!active) return;
          setUsage(res.data);
          try {
            sessionStorage.setItem("clipforge_usage_cache", JSON.stringify({ ts: Date.now(), data: res.data }));
          } catch {}
        })
        .catch((e: any) => {
          if (e?.response?.status !== 401) {
            console.error("Could not fetch usage", e);
          }
        });
    };

    fetchUsage();
    const onUsageUpdated = () => fetchUsage();
    window.addEventListener("clipforge:usage-updated", onUsageUpdated);
    return () => {
      active = false;
      window.removeEventListener("clipforge:usage-updated", onUsageUpdated);
    };
  }, [token, pathname]);

  if (isLoading || !user) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-slate-950 text-slate-300">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent" />
          <p className="text-sm font-medium">Loading ClipForge AI...</p>
        </div>
      </div>
    );
  }

  const isAdminSite = pathname?.startsWith(ADMIN_PANEL_PATH);

  // In Admin site: remove all creator tools (Projects, Studio, Edit, Upload, Batch, Calendar, Social, Brand Kit)
  const navItems = isAdminSite
    ? [
        { name: "Super Admin Panel", href: ADMIN_PANEL_PATH, icon: ShieldAlert },
        { name: "Creator Studio", href: "/dashboard", icon: LayoutDashboard },
        { name: "Settings", href: "/dashboard/settings", icon: Settings },
      ]
    : [
        { name: "Overview", href: "/dashboard", icon: LayoutDashboard },
        { name: "Projects", href: "/dashboard/projects", icon: FileVideo },
        { name: "Clip Studio", href: "/dashboard/studio", icon: Film },
        { name: "Upload Video", href: "/dashboard/upload", icon: UploadCloud },
        { name: "Batch Export", href: "/dashboard/batch", icon: Layers },
        { name: "Content Calendar", href: "/dashboard/calendar", icon: Calendar },
        { name: "Social Channels", href: "/dashboard/social", icon: Share2 },
        { name: "Niches & Streams", href: "/dashboard/niches", icon: Flame },
        { name: "Analytics", href: "/dashboard/analytics", icon: BarChart3 },
        { name: "Brand Kit", href: "/dashboard/brand-kit", icon: Palette },
        ...(user.role === "admin"
          ? [{ name: "Super Admin Panel", href: ADMIN_PANEL_PATH, icon: ShieldAlert }]
          : []),
        { name: "Settings", href: "/dashboard/settings", icon: Settings },
      ];

  return (
    <div className="flex h-screen bg-slate-950 text-slate-100 overflow-hidden">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar Navigation */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-800 bg-slate-900/95 backdrop-blur-md transition-transform duration-300 ease-in-out md:static md:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand Header */}
        <div className="flex h-16 items-center justify-between border-b border-slate-800 px-6">
          <Link href={isAdminSite ? ADMIN_PANEL_PATH : "/dashboard"} className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-indigo-600 to-pink-500 text-white shadow-md shadow-indigo-500/20">
              <Sparkles className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold text-white tracking-tight">
              ClipForge <span className="text-indigo-400">AI</span>
            </span>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="md:hidden text-slate-400 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {isAdminSite && (
          <div className="mx-4 mt-3 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[10px] font-black uppercase text-amber-300 tracking-wider flex items-center gap-1.5">
            <ShieldAlert className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            <span>Master Admin Mode</span>
          </div>
        )}

        {/* Navigation Items */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.name}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? "bg-indigo-600/15 text-indigo-400 border border-indigo-500/30 font-semibold"
                    : "text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                }`}
              >
                <Icon className={`h-4 w-4 ${isActive ? "text-indigo-400" : "text-slate-400"}`} />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </div>

        {/* Usage Quota Card */}
        {usage && (
          <div className="m-4 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 space-y-2.5 text-xs text-slate-400">
            <div className="flex items-center justify-between font-semibold text-slate-300">
              <span className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5 text-indigo-400" /> Processing</span>
              <span>
                {usage.minutes_processed} / {(usage as any).is_unlimited || usage.minutes_limit < 0 ? "Unlimited ∞" : `${usage.minutes_limit} min`}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-indigo-500 rounded-full transition-all duration-300"
                style={{
                  width: `${(usage as any).is_unlimited || usage.minutes_limit < 0 ? 100 : Math.min(100, usage.minutes_percentage)}%`,
                }}
              />
            </div>

            <div className="flex items-center justify-between font-semibold text-slate-300 pt-1">
              <span className="flex items-center gap-1.5"><HardDrive className="h-3.5 w-3.5 text-pink-400" /> Storage</span>
              <span>
                {usage.storage_mb_used} / {(usage as any).is_unlimited || usage.storage_limit_mb < 0 ? "Unlimited ∞" : `${usage.storage_limit_mb} MB`}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-pink-500 rounded-full transition-all duration-300"
                style={{
                  width: `${(usage as any).is_unlimited || usage.storage_limit_mb < 0 ? 100 : Math.min(100, usage.storage_percentage)}%`,
                }}
              />
            </div>

            {!usage.is_unlimited && usage.subscription_tier !== "agency" && (
              <Link
                href={`/pricing?plan=${usage.subscription_tier === "pro" ? "agency" : "pro"}&billing=monthly`}
                className="mt-2 flex items-center justify-center gap-1.5 w-full rounded-lg bg-gradient-to-r from-indigo-600 to-pink-600 hover:from-indigo-500 hover:to-pink-500 py-2 text-[11px] font-bold text-white shadow transition"
              >
                <Crown className="h-3.5 w-3.5" />
                <span>
                  {usage.subscription_tier === "pro" ? "Upgrade Agency (Monthly)" : "Upgrade to Pro (Monthly)"}
                </span>
              </Link>
            )}
          </div>
        )}

        {/* User Footer */}
        <div className="border-t border-slate-800 p-4 flex items-center justify-between">
          <div className="truncate pr-2">
            <p className="text-xs font-semibold text-white truncate">{user.full_name}</p>
            <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
          </div>
          <button
            onClick={logout}
            title="Log out"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-red-400 transition"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top Header */}
        <header className="flex h-16 items-center justify-between border-b border-slate-800 bg-slate-900/50 px-6 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="md:hidden rounded-lg p-2 text-slate-400 hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-medium text-slate-400 hidden sm:block">
              Workspace &bull; <span className="text-white font-semibold">{user.full_name}&apos;s Studio</span>
            </span>
          </div>

          <div className="flex items-center gap-3">
            {!isAdminSite && usage && !usage.is_unlimited && usage.subscription_tier !== "agency" && (
              <Link
                href={`/pricing?plan=${usage.subscription_tier === "pro" ? "agency" : "pro"}&billing=monthly`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 px-3 py-1.5 text-xs font-bold text-amber-300 transition"
              >
                <Crown className="h-3.5 w-3.5" />
                <span>{usage.subscription_tier === "pro" ? "Upgrade Agency" : "Upgrade to Pro"}</span>
              </Link>
            )}
            <Link
              href="/dashboard/upload"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-500 transition"
            >
              <UploadCloud className="h-4 w-4" />
              <span>Upload Video</span>
            </Link>
          </div>
        </header>

        {/* Scrollable Page Body */}
        <main className="flex-1 overflow-y-auto p-6 md:p-8">
          {children}
        </main>

        {/* In-App Live Creator Chat & Support Widget */}
        <LiveChatWidget />
      </div>
    </div>
  );
}
