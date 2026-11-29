"use client";

import React from "react";
import Link from "next/link";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import { Sparkles, ArrowRight, Video, Scissors, Captions, Share2, CheckCircle2 } from "lucide-react";

export default function HowItWorksPage() {
  const steps = [
    {
      num: "01",
      title: "Upload Your Long Video",
      desc: "Upload podcasts, webinars, tutorials, or lectures in MP4, MOV, or MKV format. Our system probes resolution, frame rates, and audio tracks automatically.",
      detail: "Supports up to 4K resolution and 2-hour video files."
    },
    {
      num: "02",
      title: "AI Speech-to-Text Transcription",
      desc: "Whisper transcribes every spoken word with millisecond-accurate timestamps in English, Hindi, or mixed Hinglish. Review the interactive transcript and make corrections inline.",
      detail: "Word-level timestamps enable animated karaoke highlighting."
    },
    {
      num: "03",
      title: "Highlight Selection & Viral Scoring",
      desc: "Our heuristic engine identifies high-converting clips based on opening questions, emotional hook keywords, and narrative completeness. Each clip is assigned an explainable Viral Score.",
      detail: "Non-maximum suppression prevents duplicate coverage of the same moment."
    },
    {
      num: "04",
      title: "Reframe, Style & Add Animated Captions",
      desc: "Turn 16:9 landscape footage into 9:16 vertical shorts. OpenCV tracks the speaker's face to keep them centered, while customizable word-highlight subtitles keep viewer retention high.",
      detail: "Export with burned-in subtitles or standalone SRT/VTT files."
    },
    {
      num: "05",
      title: "Auto-Generate Hooks & Auto-Publish",
      desc: "Our AI assistant generates 5 viral title ideas, 3 hook variants, timestamps, and hashtags. Post immediately or schedule to your persistent YouTube Shorts calendar.",
      detail: "Runs in the background even when your browser is closed."
    }
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Navbar />

      <section className="pt-20 pb-16 md:pt-28 md:pb-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-4 py-1.5 text-xs font-semibold text-indigo-300 mb-6">
            <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
            <span>Step-By-Step Walkthrough</span>
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-6xl max-w-3xl mx-auto leading-tight">
            How ClipForge AI Repurposes Video
          </h1>
          <p className="mt-6 text-lg text-slate-400 max-w-2xl mx-auto">
            A transparent breakdown of how our AI pipeline turns hours of raw footage into viral short-form assets.
          </p>
        </div>
      </section>

      <section className="pb-24">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-12">
          {steps.map((s, idx) => (
            <div
              key={s.num}
              className="relative flex flex-col md:flex-row gap-6 rounded-3xl border border-slate-800 bg-slate-900/70 p-8 hover:border-indigo-500/40 transition"
            >
              <div className="flex-shrink-0">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600/20 text-indigo-400 font-extrabold text-2xl border border-indigo-500/30">
                  {s.num}
                </span>
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-bold text-white">{s.title}</h3>
                <p className="text-sm text-slate-300 leading-relaxed">{s.desc}</p>
                <div className="flex items-center gap-2 pt-2 text-xs font-medium text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{s.detail}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <Footer />
    </div>
  );
}
