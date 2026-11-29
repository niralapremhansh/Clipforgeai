"use client";

import React, { useState } from "react";
import DashboardLayout from "../../../components/DashboardLayout";
import { useAuth } from "../../../context/AuthContext";
import api from "../../../lib/api";
import { Settings as SettingsIcon, User, Globe, Shield, Save, Check } from "lucide-react";

export default function SettingsPage() {
  const { user, refreshUser } = useAuth();
  const [fullName, setFullName] = useState(user?.full_name || "");
  const [languagePref, setLanguagePref] = useState(user?.language_pref || "en");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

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
      </div>
    </DashboardLayout>
  );
}
