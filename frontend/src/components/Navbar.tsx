"use client";

import Link from "next/link";
import { useAuth } from "../context/AuthContext";
import { ArrowRight, LayoutDashboard } from "lucide-react";
import BrandLogo from "./BrandLogo";

export default function Navbar() {
  const { user } = useAuth();

  return (
    <header className="sticky top-0 z-50 w-full border-b border-slate-800 bg-slate-950/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand Logo */}
        <Link href="/" className="group transition hover:opacity-95">
          <BrandLogo size="md" />
        </Link>

        {/* Public Navigation */}
        <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-300">
          <Link href="/features" className="hover:text-indigo-400 transition">Features</Link>
          <Link href="/how-it-works" className="hover:text-indigo-400 transition">How It Works</Link>
          <Link href="/pricing" className="hover:text-indigo-400 transition">Pricing</Link>
          <Link href="/faq" className="hover:text-indigo-400 transition">FAQ</Link>
          <Link href="/contact" className="hover:text-indigo-400 transition">Support</Link>
        </nav>

        {/* Auth CTA Buttons */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {user ? (
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 sm:gap-2 rounded-lg bg-indigo-600 px-3 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 transition whitespace-nowrap"
            >
              <LayoutDashboard className="h-4 w-4 shrink-0" />
              <span>Dashboard</span>
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="text-xs sm:text-sm font-medium text-slate-300 hover:text-white transition px-2 py-1.5 sm:px-3 sm:py-2 whitespace-nowrap"
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className="inline-flex items-center gap-1 sm:gap-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-pink-600 px-2.5 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm font-semibold text-white shadow-md shadow-indigo-600/20 hover:from-indigo-500 hover:to-pink-500 transition whitespace-nowrap"
              >
                <span>Get Started Free</span>
                <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
