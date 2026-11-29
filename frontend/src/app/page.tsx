'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import LiveChatWidget from '../components/LiveChatWidget';

const ThreeHeroCanvas = dynamic(() => import('../components/3d/ThreeHeroCanvas'), { ssr: false });
const ThreeTimelineCanvas = dynamic(() => import('../components/3d/ThreeTimelineCanvas'), { ssr: false });
const ThreeAspectCanvas = dynamic(() => import('../components/3d/ThreeAspectCanvas'), { ssr: false });
const ThreeFeatureCards = dynamic(() => import('../components/3d/ThreeFeatureCards'), { ssr: false });
import {
  Sparkles,
  Play,
  ArrowRight,
  CheckCircle2,
  Zap,
  Scissors,
  Captions,
  Crop,
  Share2,
  Calendar,
  Languages,
  Clock,
  ShieldCheck,
  TrendingUp,
  HelpCircle,
  Video,
  ChevronDown,
  ChevronUp,
  Layers,
  Bot,
  ExternalLink,
} from 'lucide-react';

export default function LandingPage() {
  const [activeFaq, setActiveFaq] = useState<number | null>(null);
  const [hoursPerWeek, setHoursPerWeek] = useState(12);
  const [heroNotice, setHeroNotice] = useState<string>('Drag the 3D Prism to inspect repurposing nodes');

  const toggleFaq = (index: number) => {
    setActiveFaq(activeFaq === index ? null : index);
  };

  const faqs = [
    {
      q: 'How does ClipForge AI combine Clucap and ScaleReach capabilities?',
      a: 'ClipForge AI merges Clucap’s animated karaoke subtitle studio and custom typography presets with ScaleReach’s multi-platform AI highlight detection, explainable 0–100 viral scoring, Hindi/English workflows, and persistent YouTube Shorts scheduling into one unified local platform.',
    },
    {
      q: 'Does the 3D WebGL engine impact video rendering speed?',
      a: 'No. The 3D scene runs on client WebGL with hardware-accelerated shaders and procedural geometry at 60 FPS, while heavy video rendering (FFmpeg) and speech recognition (faster-whisper) execute via background worker processes with zero UI lag.',
    },
    {
      q: 'Does ClipForge AI support Hindi and Hinglish videos?',
      a: 'Yes! ClipForge AI features first-class Hindi and Hinglish support. Our speech engine transcribes spoken Hindi accurately, generates Devanagari script subtitles, preserves code-mixed Hinglish phrases, and offers Indian creator templates.',
    },
    {
      q: 'Can I run this locally at zero running cost?',
      a: 'Yes. By running our local FastAPI backend with FFmpeg and faster-whisper on your PC, video processing and transcription cost ₹0 per month—completely free from expensive GPU cloud APIs.',
    },
    {
      q: 'Does scheduled publishing work if I turn off my computer?',
      a: 'Our backend uses a persistent database-backed task scheduler. Once deployed on any free or affordable hosting, scheduled posts to YouTube Shorts execute automatically without requiring your browser tab to stay open.',
    },
    {
      q: 'Can autonomous AI agents interact with ClipForge AI?',
      a: 'Yes. ClipForge AI implements Model Context Protocol (MCP) tool endpoints, allowing AI coding assistants and agent swarms to inspect projects, request clip boundaries, style captions, and trigger exports programmatically.',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between selection:bg-indigo-500 selection:text-white">
      <Navbar />

      {/* Hero Section with Interactive 3D Holographic Prism */}
      <section className="relative overflow-hidden pt-24 pb-20 md:pt-32 md:pb-28">
        {/* Glow Background Gradients */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[500px] w-[800px] rounded-full bg-gradient-to-tr from-indigo-600/25 via-pink-600/15 to-transparent blur-3xl -z-10 pointer-events-none" />

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Column: Headlines & Actions */}
            <div className="lg:col-span-7 text-left space-y-6">
              {/* Top Badge */}
              <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-4 py-1.5 text-xs font-semibold text-indigo-300 backdrop-blur-sm shadow-sm shadow-indigo-500/10">
                <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
                <span>Next-Gen Clucap & ScaleReach AI Video Engine</span>
              </div>

              {/* Main Headline */}
              <h1 className="text-4xl font-extrabold tracking-tight sm:text-6xl lg:text-7xl leading-tight sm:leading-tight">
                Turn Long Videos Into <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-pink-400 to-amber-300">
                  Viral 3D Shorts In 60s
                </span>
              </h1>

              {/* Subtitle */}
              <p className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
                Autonomous AI detects viral moments, converts 16:9 to 9:16 vertical with speaker tracking, burns animated karaoke captions, and auto-publishes to YouTube Shorts, Reels & TikTok.
              </p>

              {/* CTA Buttons */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 pt-2">
                <Link
                  href="/signup"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 px-8 py-4 text-base font-bold text-white shadow-xl shadow-indigo-600/25 hover:from-indigo-500 hover:to-pink-500 transition scale-100 hover:scale-[1.02]"
                >
                  <span>Start Free Clipping</span>
                  <ArrowRight className="h-5 w-5" />
                </Link>
                <Link
                  href="/docs"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-7 py-4 text-base font-semibold text-slate-200 hover:bg-slate-800 transition"
                >
                  <Bot className="h-4 w-4 text-indigo-400" />
                  <span>Docs & MCP Specs</span>
                </Link>
              </div>

              {/* Value Badges */}
              <div className="pt-2 flex flex-wrap items-center gap-4 text-xs text-slate-400">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" /> ₹0 Local Running Cost
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-indigo-400" /> Hindi & Hinglish Unicode
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-pink-400" /> 60FPS WebGL 3D Studio
                </span>
              </div>
            </div>

            {/* Right Column: Interactive 3D Hero Prism Rig */}
            <div className="lg:col-span-5 flex flex-col items-center justify-center">
              <div className="relative w-full max-w-md h-[460px] rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900/90 via-slate-950 to-indigo-950/30 p-2 shadow-2xl backdrop-blur-xl overflow-hidden group">
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-500/10 via-transparent to-transparent pointer-events-none" />
                <ThreeHeroCanvas onInteract={(msg) => setHeroNotice(msg)} />
              </div>
              <p className="text-[11px] text-slate-400 mt-2 font-mono flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-indigo-500 animate-ping" />
                {heroNotice}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3D Waveform Timeline & Live Simulator Section */}
      <section className="py-20 border-t border-slate-800 bg-slate-900/30 relative">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-12">
            <h2 className="text-xs font-bold uppercase tracking-widest text-indigo-400">Interactive 3D Waveform Timeline</h2>
            <p className="mt-2 text-3xl font-extrabold text-white sm:text-4xl">
              Inspect Speech Bursts & Viral Boundaries in 3D
            </p>
            <p className="mt-3 text-xs sm:text-sm text-slate-400">
              Scrub the 3D frequency bars to preview exact timestamp boundaries identified by the heuristic AI highlight detector.
            </p>
          </div>

          {/* 3D Timeline Canvas Container */}
          <div className="rounded-2xl border border-slate-800 bg-slate-950/90 p-4 shadow-2xl h-[220px] mb-12">
            <ThreeTimelineCanvas duration={60} />
          </div>

          {/* Dual Simulator: 3D Aspect Transformer + AI Viral Inspector */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-6 shadow-2xl backdrop-blur-xl">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              {/* Left: 3D Phone Chassis Aspect Morph */}
              <div className="lg:col-span-5 h-[420px] flex flex-col items-center justify-center bg-slate-950 rounded-2xl border border-slate-800/80 p-2">
                <div className="w-full text-center pb-2">
                  <span className="text-[11px] font-mono text-slate-400 uppercase tracking-wider">
                    Interactive 3D Viewport Morph
                  </span>
                </div>
                <ThreeAspectCanvas />
              </div>

              {/* Right: Real AI Viral Potential Metrics */}
              <div className="lg:col-span-7 space-y-4 text-left">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="h-8 w-8 rounded-lg bg-pink-500/20 text-pink-400 flex items-center justify-center">
                      <Zap className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-white">Heuristic Viral Potential Inspector</h3>
                      <p className="text-xs text-slate-400">Analyzed podcast candidate #1 of 5</p>
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-full text-xs font-bold font-mono bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                    Score: 94 / 100
                  </span>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  ClipForge identified an explosive opening curiosity hook ("The #1 Secret To Growth") with complete narrative payoff, optimal 154 WPM pacing, and clean sentence boundaries.
                </p>

                {/* Viral Sub-Metrics */}
                <div className="space-y-3 pt-2">
                  <div>
                    <div className="flex justify-between text-xs font-medium text-slate-300 mb-1">
                      <span>Opening Hook Strength</span>
                      <span className="text-indigo-400 font-bold">24 / 25 (96%)</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-indigo-500 to-pink-500 w-[96%]" />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-medium text-slate-300 mb-1">
                      <span>Narrative Completeness</span>
                      <span className="text-indigo-400 font-bold">23 / 25 (92%)</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-indigo-500 to-pink-500 w-[92%]" />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-medium text-slate-300 mb-1">
                      <span>Pacing & Speech Density (154 WPM)</span>
                      <span className="text-indigo-400 font-bold">20 / 20 (100%)</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div className="h-full bg-emerald-500 w-full" />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-medium text-slate-300 mb-1">
                      <span>Curiosity & Emotional Triggers</span>
                      <span className="text-indigo-400 font-bold">18 / 20 (90%)</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-amber-400 to-orange-500 w-[90%]" />
                    </div>
                  </div>
                </div>

                {/* Instant Actions Preview */}
                <div className="pt-4 border-t border-slate-800 flex flex-wrap gap-2 text-[11px]">
                  <span className="px-2.5 py-1 rounded bg-slate-900 border border-slate-800 text-slate-300">
                    🎬 9:16 Face Crop
                  </span>
                  <span className="px-2.5 py-1 rounded bg-slate-900 border border-slate-800 text-slate-300">
                    ✨ Word Karaoke Subtitles
                  </span>
                  <span className="px-2.5 py-1 rounded bg-slate-900 border border-slate-800 text-slate-300">
                    🔊 EBU Loudness Normalized
                  </span>
                  <span className="px-2.5 py-1 rounded bg-indigo-900/40 border border-indigo-700/40 text-indigo-300">
                    📅 Ready to Schedule
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive 3D Feature Cards Suite (Clucap + ScaleReach Combined) */}
      <section className="py-20 border-t border-slate-800">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="text-xs font-bold uppercase tracking-widest text-indigo-400">Integrated Capabilities</h2>
            <p className="mt-2 text-3xl font-extrabold text-white sm:text-4xl">
              Clucap Studio + ScaleReach Engine in One Platform
            </p>
            <p className="mt-3 text-xs sm:text-sm text-slate-400">
              Hover over cards to activate 3D perspective glints. Click any card to launch directly into the studio.
            </p>
          </div>

          <ThreeFeatureCards />
        </div>
      </section>

      {/* Creator ROI Calculator */}
      <section className="py-20 border-t border-slate-800 bg-slate-900/30">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-xs font-bold uppercase tracking-widest text-indigo-400">Creator ROI & Hours Saved</h2>
          <p className="mt-2 text-3xl font-extrabold text-white">
            Calculate How Much Time & Money You Save
          </p>

          <div className="mt-10 rounded-2xl border border-slate-800 bg-slate-900 p-8 text-left space-y-6">
            <div>
              <div className="flex justify-between items-center text-sm font-semibold text-white mb-2">
                <span>Hours spent editing video shorts per week:</span>
                <span className="text-indigo-400 text-lg font-bold">{hoursPerWeek} hrs/week</span>
              </div>
              <input
                suppressHydrationWarning
                type="range"
                min="2"
                max="30"
                value={hoursPerWeek}
                onChange={(e) => setHoursPerWeek(Number(e.target.value))}
                className="w-full accent-indigo-500 cursor-pointer"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-800 text-center">
              <div className="rounded-xl bg-slate-950 p-4 border border-slate-800">
                <p className="text-xs text-slate-400">Hours Saved Per Month</p>
                <p className="text-2xl font-extrabold text-indigo-400 mt-1">
                  {Math.round(hoursPerWeek * 3.5)} hrs
                </p>
              </div>

              <div className="rounded-xl bg-slate-950 p-4 border border-slate-800">
                <p className="text-xs text-slate-400">Agency Cost Saved</p>
                <p className="text-2xl font-extrabold text-emerald-400 mt-1">
                  ₹{((hoursPerWeek * 3.5) * 600).toLocaleString('en-IN')}
                </p>
              </div>

              <div className="rounded-xl bg-slate-950 p-4 border border-slate-800">
                <p className="text-xs text-slate-400">ClipForge AI Cost</p>
                <p className="text-2xl font-extrabold text-pink-400 mt-1">
                  ₹0 – ₹499
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Section (INR Plans) */}
      <section className="py-20 border-t border-slate-800">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="text-xs font-bold uppercase tracking-widest text-indigo-400">Simple, Transparent Pricing</h2>
            <p className="mt-2 text-3xl font-extrabold text-white sm:text-4xl">
              Invest In Your Growth, Not Expensive GPU Cloud Bills
            </p>
            <p className="mt-3 text-sm text-slate-400">
              Run locally forever at ₹0 cost, or upgrade for cloud automated background rendering.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            {/* Free Plan */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-8 flex flex-col justify-between">
              <div>
                <h3 className="text-lg font-bold text-white">Local Creator</h3>
                <p className="text-xs text-slate-400 mt-1">100% Free Forever for local desktop processing.</p>
                <div className="mt-6 flex items-baseline">
                  <span className="text-4xl font-extrabold text-white">₹0</span>
                  <span className="text-slate-400 text-xs ml-2">/ month</span>
                </div>
                <ul className="mt-6 space-y-3 text-xs text-slate-300">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                    <span>Local Whisper AI Speech Recognition</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                    <span>Unlimited Local Video Exports</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                    <span>Full 3D WebGL Studio & Timeline</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                    <span>Hindi, Hinglish & English Subtitles</span>
                  </li>
                </ul>
              </div>
              <Link
                href="/signup"
                className="mt-8 w-full py-3 rounded-xl border border-slate-700 bg-slate-800 text-center text-xs font-bold text-white hover:bg-slate-700 transition"
              >
                Download & Start Free
              </Link>
            </div>

            {/* Starter Plan */}
            <div className="relative rounded-2xl border-2 border-indigo-500 bg-slate-900 p-8 flex flex-col justify-between shadow-2xl shadow-indigo-500/20">
              <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-gradient-to-r from-indigo-500 to-pink-500 text-[10px] font-bold uppercase tracking-wider text-white">
                Most Popular
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Creator Pro</h3>
                <p className="text-xs text-slate-400 mt-1">For active creators publishing daily shorts.</p>
                <div className="mt-6 flex items-baseline">
                  <span className="text-4xl font-extrabold text-white">₹499</span>
                  <span className="text-slate-400 text-xs ml-2">/ month ($6 USD)</span>
                </div>
                <ul className="mt-6 space-y-3 text-xs text-slate-300">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-indigo-400 shrink-0" />
                    <span>Everything in Local Creator</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-indigo-400 shrink-0" />
                    <span>Persistent Background Scheduler</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-indigo-400 shrink-0" />
                    <span>Direct YouTube Shorts Auto-Publish</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-indigo-400 shrink-0" />
                    <span>Custom Brand Watermark & Fonts</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-indigo-400 shrink-0" />
                    <span>Batch Multi-Clip ZIP Downloads</span>
                  </li>
                </ul>
              </div>
              <Link
                href="/signup"
                className="mt-8 w-full py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-pink-600 text-center text-xs font-bold text-white hover:from-indigo-500 hover:to-pink-500 transition shadow-lg shadow-indigo-600/30"
              >
                Get Started
              </Link>
            </div>

            {/* Agency / Studio Plan */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-8 flex flex-col justify-between">
              <div>
                <h3 className="text-lg font-bold text-white">Studio Scale</h3>
                <p className="text-xs text-slate-400 mt-1">For production teams & agencies managing multiple channels.</p>
                <div className="mt-6 flex items-baseline">
                  <span className="text-4xl font-extrabold text-white">₹1,499</span>
                  <span className="text-slate-400 text-xs ml-2">/ month ($18 USD)</span>
                </div>
                <ul className="mt-6 space-y-3 text-xs text-slate-300">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-pink-400 shrink-0" />
                    <span>Everything in Creator Pro</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-pink-400 shrink-0" />
                    <span>Unlimited Channels & Workspaces</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-pink-400 shrink-0" />
                    <span>Priority Multi-Core Video Queue</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-pink-400 shrink-0" />
                    <span>Dedicated MCP AI Agent Tool Access</span>
                  </li>
                </ul>
              </div>
              <Link
                href="/signup"
                className="mt-8 w-full py-3 rounded-xl border border-slate-700 bg-slate-800 text-center text-xs font-bold text-white hover:bg-slate-700 transition"
              >
                Contact Sales
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Searchable FAQ Accordion */}
      <section className="py-20 border-t border-slate-800 bg-slate-900/40">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-xs font-bold uppercase tracking-widest text-indigo-400">Got Questions?</h2>
            <p className="mt-2 text-3xl font-extrabold text-white">
              Frequently Asked Questions
            </p>
          </div>

          <div className="space-y-4">
            {faqs.map((faq, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-slate-800 bg-slate-900 overflow-hidden transition"
              >
                <button
                  suppressHydrationWarning
                  onClick={() => toggleFaq(idx)}
                  className="w-full px-6 py-4 text-left flex items-center justify-between text-sm sm:text-base font-semibold text-white hover:bg-slate-800/50"
                >
                  <span>{faq.q}</span>
                  {activeFaq === idx ? (
                    <ChevronUp className="h-4 w-4 text-indigo-400 shrink-0" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
                  )}
                </button>
                {activeFaq === idx && (
                  <div className="px-6 pb-4 pt-1 text-xs sm:text-sm text-slate-300 border-t border-slate-800/60 leading-relaxed bg-slate-950/40">
                    {faq.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      <Footer />
      <LiveChatWidget />
    </div>
  );
}
