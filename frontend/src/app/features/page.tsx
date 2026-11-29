"use client";

import React from "react";
import Link from "next/link";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import {
  Sparkles,
  Scissors,
  Captions,
  Crop,
  Share2,
  Calendar,
  Languages,
  CheckCircle2,
  Zap,
  ArrowRight,
  ShieldCheck,
  Video,
  Layers,
  FileQuestion
} from "lucide-react";

export default function FeaturesPage() {
  const featureList = [
    {
      icon: Scissors,
      color: "from-indigo-500 to-indigo-700",
      title: "Intelligent AI Clip Detection",
      desc: "Our deep transcript analysis pipeline identifies high-retention moments based on question hooks, intriguing insights, storytelling completeness, and optimal speech pacing (130-170 WPM).",
      bullets: [
        "Sentence boundary detection prevents mid-thought cuts",
        "Explainable estimated Viral Potential Score (0-100)",
        "Configurable minimum & maximum clip durations",
        "Overlap suppression ensures variety across highlights"
      ]
    },
    {
      icon: Captions,
      color: "from-pink-500 to-pink-700",
      title: "Animated Karaoke Subtitles",
      desc: "Retain viewer attention with dynamic, word-by-word highlighted captions inspired by top creators like Alex Hormozi and MrBeast.",
      bullets: [
        "Active word-level synchronization using Whisper timestamps",
        "Custom font sizing, primary fill, and accent highlight colors",
        "Top, middle, and bottom safe-area margin positioning",
        "Full Devanagari font rendering support for Hindi & Hinglish"
      ]
    },
    {
      icon: Crop,
      color: "from-amber-500 to-amber-700",
      title: "Smart Vertical Reframing",
      desc: "Convert standard 16:9 landscape footage into punchy 9:16 vertical shorts, 1:1 square feeds, or 4:5 portrait formats.",
      bullets: [
        "OpenCV face detection centers speaker smoothly in vertical frame",
        "Blurred background pillarbox fill option for wide shots",
        "Interactive manual framing offset controls",
        "Preserves high-definition 1080x1920 crisp output"
      ]
    },
    {
      icon: Sparkles,
      color: "from-emerald-500 to-emerald-700",
      title: "AI Content & Metadata Assistant",
      desc: "Never struggle with title brainstorms or hashtag research again. Generates high-converting creator metadata in seconds.",
      bullets: [
        "5 viral YouTube Shorts & Reels title suggestions with emojis",
        "3 high-energy opening hook alternatives",
        "SEO-rich descriptions with auto-generated chapter timestamps",
        "Targeted hashtag packs optimized for platform search algorithms"
      ]
    },
    {
      icon: Calendar,
      color: "from-sky-500 to-sky-700",
      title: "Persistent Auto-Scheduler",
      desc: "Durable database-backed scheduling system that continues publishing on your selected timetable even when your browser is closed.",
      bullets: [
        "Direct Google OAuth 2.0 integration for YouTube Data API v3",
        "Idempotency controls prevent accidental duplicate posts",
        "Timezone-aware calendar with draft, scheduled & published states",
        "Automatic retry policies for recoverable platform API errors"
      ]
    },
    {
      icon: Languages,
      color: "from-purple-500 to-purple-700",
      title: "India-First Hinglish & Education Presets",
      desc: "Purpose-built for educators, tutors, and creators across India and global bilingual markets.",
      bullets: [
        "Accurate Hindi speech recognition with phonetic Hinglish support",
        "Lecture-to-Shorts summary & key takeaways generator",
        "Interactive educational MCQ / quiz question generation from lessons",
        "Zero expensive cloud API dependency: runs locally for ₹0/mo"
      ]
    }
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Navbar />

      <section className="pt-20 pb-16 md:pt-28 md:pb-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-4 py-1.5 text-xs font-semibold text-indigo-300 mb-6">
            <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
            <span>Complete Feature Suite</span>
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-6xl max-w-4xl mx-auto leading-tight">
            Every Tool to Turn Long Videos Into{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-pink-400 to-amber-300">
              High-Reach Short Form
            </span>
          </h1>
          <p className="mt-6 text-lg text-slate-400 max-w-2xl mx-auto">
            From local speech transcription to automated YouTube Shorts publishing, ClipForge AI provides an end-to-end studio pipeline.
          </p>
        </div>
      </section>

      {/* Feature Deep Dive Grid */}
      <section className="pb-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-16">
          {featureList.map((feat, index) => {
            const Icon = feat.icon;
            const isReversed = index % 2 === 1;
            return (
              <div
                key={feat.title}
                className={`grid grid-cols-1 md:grid-cols-12 gap-8 items-center rounded-3xl border border-slate-800 bg-slate-900/60 p-8 sm:p-10 ${
                  isReversed ? "md:flex-row-reverse" : ""
                }`}
              >
                <div className={`md:col-span-7 space-y-4 ${isReversed ? "md:order-2" : "md:order-1"}`}>
                  <div className={`inline-flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-tr ${feat.color} text-white shadow-lg`}>
                    <Icon className="h-6 w-6" />
                  </div>
                  <h2 className="text-2xl font-bold text-white">{feat.title}</h2>
                  <p className="text-sm text-slate-300 leading-relaxed">{feat.desc}</p>

                  <ul className="space-y-2.5 pt-2">
                    {feat.bullets.map((b, i) => (
                      <li key={i} className="flex items-center gap-2.5 text-xs text-slate-400">
                        <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className={`md:col-span-5 rounded-2xl border border-slate-800 bg-slate-950 p-6 flex flex-col justify-center items-center text-center space-y-3 ${isReversed ? "md:order-1" : "md:order-2"}`}>
                  <div className="h-16 w-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                    <Zap className="h-8 w-8" />
                  </div>
                  <h3 className="text-sm font-semibold text-white">ScaleReach-Level Accuracy</h3>
                  <p className="text-xs text-slate-400">
                    Built with local FFmpeg, faster-whisper, and OpenCV computer vision for deterministic, real execution.
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 border-t border-slate-800 bg-slate-900/40 text-center">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-extrabold text-white">Experience ClipForge AI In Action</h2>
          <p className="mt-4 text-sm text-slate-400">Upload your first video and watch candidate highlights appear in under a minute.</p>
          <div className="mt-8 flex justify-center">
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-pink-600 px-8 py-3.5 text-base font-bold text-white shadow-lg hover:from-indigo-500 hover:to-pink-500 transition"
            >
              <span>Get Started Free</span>
              <ArrowRight className="h-5 w-5" />
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
