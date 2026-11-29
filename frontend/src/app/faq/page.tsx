"use client";

import React, { useState } from "react";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import { Sparkles, HelpCircle, ChevronDown, ChevronUp } from "lucide-react";

export default function FAQPage() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const faqs = [
    {
      q: "What makes ClipForge AI different from other clipping tools?",
      a: "Unlike tools that require expensive cloud GPU subscriptions and charge per-minute rates, ClipForge AI is built with open-source models (faster-whisper and FFmpeg) that can run directly on your own hardware for ₹0 running cost, while offering full Hindi and Hinglish support."
    },
    {
      q: "How does the estimated Viral Score work?",
      a: "The Viral Score (0-100) is an explainable heuristic rating based on five factors: 1) Opening Hook Strength (0-25), 2) Standalone Meaning & Completeness (0-25), 3) Speech Density & Pacing (0-20), 4) Curiosity and Emotion triggers (0-15), and 5) Shorts/Reels duration sweet spot (0-15). It helps you select the strongest parts without guessing."
    },
    {
      q: "Can I burn subtitles in Hindi (Devanagari script)?",
      a: "Yes. ClipForge AI supports Unicode Devanagari fonts (such as Noto Sans Devanagari and Nirmala UI) for burned-in subtitles with custom stroke, color, shadow, and word-by-word karaoke highlighting."
    },
    {
      q: "What video formats are supported?",
      a: "We support MP4, MOV, MKV, WebM, and AVI formats at up to 4K resolution and 60 frames per second."
    },
    {
      q: "How does YouTube Shorts publishing work?",
      a: "You can securely connect your YouTube channel via Google OAuth 2.0. ClipForge AI uses the official YouTube Data API v3 to upload your rendered MP4 video, set titles, description, tags, and publish either immediately or via our persistent database-backed scheduler."
    },
    {
      q: "Do you train AI models on my private video footage?",
      a: "No. ClipForge AI operates private project storage. Your uploaded and rendered videos are processed locally and never used to train public machine learning models."
    }
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Navbar />

      <section className="pt-20 pb-16 md:pt-28 md:pb-24">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-4 py-1.5 text-xs font-semibold text-indigo-300 mb-6">
            <HelpCircle className="h-3.5 w-3.5 text-indigo-400" />
            <span>Questions & Answers</span>
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl text-white">
            Frequently Asked Questions
          </h1>
          <p className="mt-4 text-base text-slate-400">
            Have questions about how ClipForge AI works, pricing, or video processing? Find answers below.
          </p>
        </div>
      </section>

      <section className="pb-24">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 space-y-4">
          {faqs.map((faq, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-slate-800 bg-slate-900/80 overflow-hidden"
            >
              <button
                onClick={() => setOpenIndex(openIndex === idx ? null : idx)}
                className="w-full px-6 py-5 text-left flex items-center justify-between text-base font-semibold text-white hover:text-indigo-400 transition"
              >
                <span>{faq.q}</span>
                {openIndex === idx ? (
                  <ChevronUp className="h-5 w-5 text-indigo-400 shrink-0" />
                ) : (
                  <ChevronDown className="h-5 w-5 text-slate-400 shrink-0" />
                )}
              </button>
              {openIndex === idx && (
                <div className="px-6 pb-6 text-sm text-slate-300 leading-relaxed border-t border-slate-800/80 pt-4">
                  {faq.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      <Footer />
    </div>
  );
}
