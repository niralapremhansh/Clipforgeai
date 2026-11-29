import React from "react";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";

export default function TermsOfServicePage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Navbar />

      <section className="pt-20 pb-16 md:pt-28 md:pb-24">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-extrabold text-white mb-6">Terms of Service</h1>

          <div className="prose prose-invert max-w-none text-slate-300 space-y-6 text-sm leading-relaxed">
            <p><strong>Effective Date:</strong> October 2026</p>

            <h2 className="text-lg font-bold text-white">1. Acceptance of Terms</h2>
            <p>
              By accessing or using ClipForge AI, you agree to comply with and be bound by these Terms of Service. If you do not agree to these terms, please do not use the application.
            </p>

            <h2 className="text-lg font-bold text-white">2. User Ownership of Content</h2>
            <p>
              You retain 100% intellectual property ownership of all videos, audio files, and transcripts you upload to ClipForge AI. You are solely responsible for ensuring you have the legal right or license to repurpose and publish the media content you process.
            </p>

            <h2 className="text-lg font-bold text-white">3. Third-Party Platform Policies</h2>
            <p>
              When publishing content through connected social accounts (such as YouTube Shorts, Instagram, or TikTok), you agree to comply strictly with the respective platform terms of service, community guidelines, and copyright policies. ClipForge AI does not bypass platform restrictions or API quotas.
            </p>

            <h2 className="text-lg font-bold text-white">4. Disclaimer of Viral Guarantees</h2>
            <p>
              The Viral Potential Score provided by ClipForge AI is an explainable heuristic estimate based on speech density, hook indicators, and duration fit. It is provided for strategic guidance and does not constitute a guarantee of future view counts, algorithmic impressions, or audience engagement.
            </p>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
