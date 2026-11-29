'use client';

import React, { useState } from 'react';
import Navbar from '../../components/Navbar';
import Footer from '../../components/Footer';
import {
  BookOpen,
  Code2,
  Terminal,
  Cpu,
  Sparkles,
  ShieldCheck,
  Video,
  Layers,
  ChevronRight,
  Copy,
  Check,
  Bot
} from 'lucide-react';

export default function DocsPage() {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'quickstart' | 'api' | '3d' | 'mcp' | 'costs'>('quickstart');

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-20 w-full flex-1">
        {/* Header */}
        <div className="border-b border-slate-800 pb-8 mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs font-semibold mb-3">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Developer & Creator Documentation</span>
          </div>
          <h1 className="text-4xl font-extrabold text-white sm:text-5xl">
            ClipForge AI Documentation
          </h1>
          <p className="mt-3 text-slate-400 max-w-3xl text-sm sm:text-base">
            Complete technical guide to ClipForge AI's architecture, local video processing engine, 3D WebGL studio, REST APIs, and AI Agent MCP integration.
          </p>

          {/* Navigation Tabs */}
          <div className="flex flex-wrap gap-2 mt-8">
            {[
              { id: 'quickstart', label: '🚀 Quickstart', icon: Terminal },
              { id: 'api', label: '⚡ REST API Reference', icon: Code2 },
              { id: '3d', label: '🎮 3D WebGL Engine', icon: Layers },
              { id: 'mcp', label: '🤖 AI Agent & MCP Server', icon: Bot },
              { id: 'costs', label: '💰 INR Economics', icon: Cpu },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 ${
                  activeTab === tab.id
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                    : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                <tab.icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Tab 1: Quickstart */}
        {activeTab === 'quickstart' && (
          <div className="space-y-10">
            <section className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <Terminal className="w-5 h-5 text-indigo-400" />
                <span>Local Installation & Development (₹0 Monthly Cost)</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                ClipForge AI is engineered to execute speech recognition (faster-whisper), computer vision reframing (OpenCV), and video editing (FFmpeg) completely on your local computer, eliminating expensive cloud GPU bills.
              </p>

              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-white">1. Prerequisites</h3>
                <ul className="list-disc list-inside text-xs sm:text-sm text-slate-400 space-y-1">
                  <li>Python 3.10+ (configured on PATH)</li>
                  <li>Node.js 20+ & npm (`node -v`)</li>
                  <li>FFmpeg 7.0+ or 8.0+ installed and added to system PATH</li>
                </ul>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="font-semibold text-slate-200">Terminal Command: Start Backend & Frontend</span>
                  <button
                    onClick={() => copyToClipboard('npm run dev:backend\nnpm run dev:frontend', 'qs-cmd')}
                    className="flex items-center gap-1 text-indigo-400 hover:text-indigo-300"
                  >
                    {copiedId === 'qs-cmd' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedId === 'qs-cmd' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <pre className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-emerald-400 overflow-x-auto">
{`# Terminal 1: Python FastAPI REST backend (Port 5000)
npm run dev:backend

# Terminal 2: Next.js 15 Web Application (Port 3000)
npm run dev:frontend`}
                </pre>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="font-semibold text-slate-200">Docker Single-Command Startup</span>
                  <button
                    onClick={() => copyToClipboard('docker compose up --build', 'qs-docker')}
                    className="flex items-center gap-1 text-indigo-400 hover:text-indigo-300"
                  >
                    {copiedId === 'qs-docker' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedId === 'qs-docker' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <pre className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-cyan-400 overflow-x-auto">
{`docker compose up --build`}
                </pre>
              </div>
            </section>
          </div>
        )}

        {/* Tab 2: REST API Reference */}
        {activeTab === 'api' && (
          <div className="space-y-8">
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6">
              <h2 className="text-xl font-bold text-white mb-2">ClipForge AI REST API Reference</h2>
              <p className="text-xs sm:text-sm text-slate-400 mb-6">
                All requests to protected routes require a Bearer JWT Token in the Authorization header: <code className="text-indigo-400 bg-slate-950 px-2 py-0.5 rounded">Authorization: Bearer &lt;token&gt;</code>.
              </p>

              <div className="space-y-4">
                {[
                  { method: 'POST', path: '/api/auth/register', desc: 'Register a new user account with PBKDF2 salt hashing' },
                  { method: 'POST', path: '/api/auth/login', desc: 'Authenticate and receive cryptographic JWT bearer token' },
                  { method: 'POST', path: '/api/projects/upload', desc: 'Direct upload video file and probe codecs via FFprobe' },
                  { method: 'POST', path: '/api/transcription/{id}', desc: 'Run local Whisper speech recognition with word timestamps' },
                  { method: 'POST', path: '/api/clips/detect/{id}', desc: 'Run heuristic highlight detection & 0-100 viral score' },
                  { method: 'POST', path: '/api/render/{clip_id}', desc: 'FFmpeg render 9:16 vertical crop with burned-in ASS subtitles' },
                  { method: 'POST', path: '/api/assistant/generate/{id}', desc: 'Generate 5 viral titles, 3 hooks, SEO copy & quiz MCQs' },
                  { method: 'POST', path: '/api/thumbnails/generate/{id}', desc: 'Extract keyframe & apply Pillow bold text banner' },
                  { method: 'POST', path: '/api/social/schedule', desc: 'Schedule clip for automated YouTube Shorts publication' },
                  { method: 'POST', path: '/api/clips/batch/download', desc: 'Package multiple rendered clips into a single ZIP archive' },
                ].map((ep, i) => (
                  <div key={i} className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-xl bg-slate-950 border border-slate-800 gap-2">
                    <div className="flex items-center gap-3">
                      <span className="px-2.5 py-1 rounded text-xs font-mono font-bold bg-indigo-600/20 text-indigo-400 border border-indigo-500/30">
                        {ep.method}
                      </span>
                      <span className="text-xs sm:text-sm font-mono text-slate-200">{ep.path}</span>
                    </div>
                    <span className="text-xs text-slate-400">{ep.desc}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: 3D WebGL Engine */}
        {activeTab === '3d' && (
          <div className="space-y-8">
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <Layers className="w-5 h-5 text-indigo-400" />
                <span>3D WebGL Creative Studio Technology</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                ClipForge AI features a suite of procedural Three.js WebGL visualizers that elevate video repurposing from flat static dashboards into a futuristic creative command center.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                  <h3 className="text-sm font-bold text-indigo-400">1. Hero Prism & Rig</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Interactive double-mesh octahedron with physical transmission, refractive glass core, orbiting repurposing nodes, and 200 procedural floating ambient particles. Supports 360° drag rotation and inertia damping.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                  <h3 className="text-sm font-bold text-cyan-400">2. 3D Waveform Timeline</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    48-bar frequency field simulating human speech dynamics. Features an interactive 3D needle scrubber, highlight bracket rendering, and real-time timestamp feedback.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                  <h3 className="text-sm font-bold text-pink-400">3. 3D Phone Chassis Morph</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Interactive 3D smartphone chassis that dynamically morphs aspect ratio crop bounds between 9:16 Vertical, 1:1 Square, and 16:9 Landscape, complete with safe-zone dashed guides.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 4: AI Agent & MCP Server */}
        {activeTab === 'mcp' && (
          <div className="space-y-8">
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <Bot className="w-5 h-5 text-indigo-400" />
                <span>Model Context Protocol (MCP) Server Integration</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                ClipForge AI exposes standardized MCP tool endpoints allowing external autonomous AI agents (such as Claude Desktop, Cursor, or Antigravity) to programmatically ingest videos, request highlights, adjust caption styling, and publish clips.
              </p>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                <span className="text-xs font-semibold text-slate-200">Exposed MCP Tools Definition (JSON-RPC)</span>
                <pre className="p-3 rounded-lg bg-slate-900 text-xs font-mono text-amber-300 overflow-x-auto">
{`{
  "tools": [
    {
      "name": "clipforge_detect_highlights",
      "description": "Scans transcript and returns top viral clip candidates with 0-100 scores",
      "inputSchema": {
        "type": "object",
        "properties": {
          "projectId": { "type": "string" },
          "minDuration": { "type": "number", "default": 20 },
          "maxDuration": { "type": "number", "default": 55 }
        },
        "required": ["projectId"]
      }
    },
    {
      "name": "clipforge_render_clip",
      "description": "Renders a 9:16 vertical clip with karaoke subtitles and speaker reframing",
      "inputSchema": {
        "type": "object",
        "properties": {
          "clipId": { "type": "string" },
          "aspectRatio": { "type": "string", "enum": ["9:16", "1:1", "16:9"] },
          "subtitleStyle": { "type": "string", "enum": ["bounce", "glow", "neon", "minimal"] }
        },
        "required": ["clipId"]
      }
    }
  ]
}`}
                </pre>
              </div>
            </div>
          </div>
        )}

        {/* Tab 5: INR Economics */}
        {activeTab === 'costs' && (
          <div className="space-y-8">
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <Cpu className="w-5 h-5 text-indigo-400" />
                <span>Zero-Cost Local Architecture vs Cloud SaaS</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Compare actual operating costs between traditional cloud-based video clipping platforms and ClipForge AI's optimized local runtime.
              </p>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="border-b border-slate-800 text-slate-400">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Service / Layer</th>
                      <th className="py-3 px-4 font-semibold">Cloud SaaS (Opus/ScaleReach)</th>
                      <th className="py-3 px-4 font-semibold text-emerald-400 font-bold">ClipForge AI</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-slate-300">
                    <tr>
                      <td className="py-3 px-4 font-medium text-white">Speech Transcription</td>
                      <td className="py-3 px-4">OpenAI Whisper API (₹250 / 10 hrs)</td>
                      <td className="py-3 px-4 text-emerald-400 font-semibold">₹0 (faster-whisper int8 CPU)</td>
                    </tr>
                    <tr>
                      <td className="py-3 px-4 font-medium text-white">Video Reframing & Render</td>
                      <td className="py-3 px-4">Cloud GPU Worker (₹2,500/mo)</td>
                      <td className="py-3 px-4 text-emerald-400 font-semibold">₹0 (FFmpeg 8.0 & OpenCV local)</td>
                    </tr>
                    <tr>
                      <td className="py-3 px-4 font-medium text-white">Database Storage</td>
                      <td className="py-3 px-4">Managed AWS RDS (₹1,500/mo)</td>
                      <td className="py-3 px-4 text-emerald-400 font-semibold">₹0 (SQLite WAL / Supabase Free)</td>
                    </tr>
                    <tr>
                      <td className="py-3 px-4 font-medium text-white">Social Media Publishing</td>
                      <td className="py-3 px-4">Ayrshare API ($49/mo = ₹4,100/mo)</td>
                      <td className="py-3 px-4 text-emerald-400 font-semibold">₹0 (Official YouTube Data API v3)</td>
                    </tr>
                    <tr className="bg-indigo-950/20 font-bold text-white">
                      <td className="py-3.5 px-4">Monthly Running Cost</td>
                      <td className="py-3.5 px-4 text-rose-400">₹4,500 – ₹8,500 / mo</td>
                      <td className="py-3.5 px-4 text-emerald-400 text-base">₹0 – ₹499 / mo 🏆</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
