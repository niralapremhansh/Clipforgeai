'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Sparkles, Video, Type, Wand2, Calendar, Download, ArrowRight, CheckCircle2 } from 'lucide-react';

interface FeatureItem {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  icon: any;
  color: string;
  glow: string;
  link: string;
  bulletPoints: string[];
}

const features: FeatureItem[] = [
  {
    id: 'detector',
    title: 'AI Viral Highlight Detection',
    subtitle: 'Extracts 15s–60s gold nuggets from podcasts & lectures using sentence boundaries and curiosity hooks.',
    badge: 'ScaleReach Engine',
    icon: Sparkles,
    color: 'from-amber-500 to-orange-600',
    glow: 'rgba(245, 158, 11, 0.25)',
    link: '/dashboard/upload',
    bulletPoints: [
      'Explainable 0–100 Viral Potential Score',
      'Hindi, Hinglish & English hook triggers',
      'Speech density & WPM pacing analysis',
      'Non-maximum overlap suppression',
    ],
  },
  {
    id: 'subtitles',
    title: 'Clucap Karaoke Subtitles',
    subtitle: 'Word-by-word animated kinetic captions with custom colors, fonts, glow, and outline styling.',
    badge: 'Clucap Studio',
    icon: Type,
    color: 'from-cyan-400 to-blue-600',
    glow: 'rgba(6, 182, 212, 0.25)',
    link: '/dashboard/projects',
    bulletPoints: [
      'Real ASS format with per-word timing',
      'Devanagari Unicode & Hinglish support',
      'Green-screen & transparent overlays',
      'TikTok & Reels safe-zone guides',
    ],
  },
  {
    id: 'reframer',
    title: 'Smart 9:16 Auto-Reframing',
    subtitle: 'Converts widescreen 16:9 landscape videos into vertical shorts while keeping the speaker in focus.',
    badge: 'OpenCV Vision',
    icon: Video,
    color: 'from-purple-500 to-indigo-600',
    glow: 'rgba(168, 85, 247, 0.25)',
    link: '/dashboard/projects',
    bulletPoints: [
      'Face detection & speaker centering',
      'Blurred background fill for landscape',
      'EBU R128 dialogue audio normalization',
      '1:1 Square & 9:16 Vertical outputs',
    ],
  },
  {
    id: 'assistant',
    title: 'AI Content & Quiz Assistant',
    subtitle: 'Auto-generates 5 viral titles, 3 hooks, SEO copy, platform hashtags, and ed-tech revision quizzes.',
    badge: 'Creator Suite',
    icon: Wand2,
    color: 'from-pink-500 to-rose-600',
    glow: 'rgba(236, 72, 153, 0.25)',
    link: '/dashboard/projects',
    bulletPoints: [
      '5 viral title candidates per clip',
      'Scroll-stopping opening hooks',
      '4-option educational MCQs for students',
      'SEO descriptions & trending hashtags',
    ],
  },
  {
    id: 'scheduler',
    title: 'Persistent Social Scheduler',
    subtitle: 'Auto-publish directly to YouTube Shorts on a persistent background thread that survives browser closing.',
    badge: 'Persistent Poller',
    icon: Calendar,
    color: 'from-emerald-400 to-teal-600',
    glow: 'rgba(16, 185, 129, 0.25)',
    link: '/dashboard/calendar',
    bulletPoints: [
      'Official Google OAuth 2.0 integration',
      'YouTube Data API v3 auto-publishing',
      'Queue survives closed tabs & server restarts',
      'Time zone aware content calendar',
    ],
  },
  {
    id: 'batch',
    title: 'Batch Export & Brand Kits',
    subtitle: 'Render multiple clips in parallel and download a packaged ZIP archive with custom creator watermarks.',
    badge: 'Enterprise Queue',
    icon: Download,
    color: 'from-blue-500 to-indigo-700',
    glow: 'rgba(59, 130, 246, 0.25)',
    link: '/dashboard/batch',
    bulletPoints: [
      'One-click multi-clip ZIP bundle download',
      'Custom watermark & brand typography',
      'High-contrast thumbnail generation',
      'Multi-tenant workspace isolation',
    ],
  },
];

export default function ThreeFeatureCards() {
  const [hoveredCard, setHoveredCard] = useState<string | null>(null);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {features.map((feature) => {
        const Icon = feature.icon;
        const isHovered = hoveredCard === feature.id;

        return (
          <div
            key={feature.id}
            onMouseEnter={() => setHoveredCard(feature.id)}
            onMouseLeave={() => setHoveredCard(null)}
            className="group relative rounded-2xl p-6 transition-all duration-300 transform perspective-1000 hover:-translate-y-2 cursor-pointer flex flex-col justify-between"
            style={{
              background: 'linear-gradient(135deg, rgba(30, 41, 59, 0.75) 0%, rgba(15, 23, 42, 0.9) 100%)',
              border: isHovered
                ? '1px solid rgba(129, 140, 248, 0.8)'
                : '1px solid rgba(51, 65, 85, 0.6)',
              boxShadow: isHovered
                ? `0 20px 40px -15px ${feature.glow}, 0 0 25px -5px ${feature.glow}`
                : '0 10px 25px -10px rgba(0, 0, 0, 0.5)',
            }}
          >
            {/* Top Row: Icon & Badge */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <div
                  className={`w-12 h-12 rounded-xl bg-gradient-to-tr ${feature.color} flex items-center justify-center text-white shadow-lg shadow-black/40 group-hover:scale-110 transition-transform`}
                >
                  <Icon className="w-6 h-6" />
                </div>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-800/80 border border-slate-700/60 text-slate-300">
                  {feature.badge}
                </span>
              </div>

              {/* Title & Subtitle */}
              <h3 className="text-lg font-bold text-white group-hover:text-cyan-300 transition-colors">
                {feature.title}
              </h3>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                {feature.subtitle}
              </p>

              {/* Bullet Points */}
              <div className="mt-4 pt-4 border-t border-slate-800/80 space-y-2">
                {feature.bulletPoints.map((pt, i) => (
                  <div key={i} className="flex items-center gap-2 text-xs text-slate-300">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>{pt}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Bottom Action Link */}
            <div className="mt-6 pt-3">
              <Link
                href={feature.link}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-400 group-hover:text-indigo-300 group-hover:translate-x-1 transition-all"
              >
                <span>Launch in Studio</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        );
      })}
    </div>
  );
}
