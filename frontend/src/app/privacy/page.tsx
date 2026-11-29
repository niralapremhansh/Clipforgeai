import React from "react";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import { ShieldCheck } from "lucide-react";

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Navbar />

      <section className="pt-20 pb-16 md:pt-28 md:pb-24">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="h-10 w-10 rounded-xl bg-indigo-600/20 text-indigo-400 flex items-center justify-center">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-3xl font-extrabold text-white">Privacy Policy</h1>
              <p className="text-xs text-slate-400 mt-0.5">ClipForge AI &mdash; Effective Date: November 29, 2026</p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 sm:p-8 space-y-6 text-sm text-slate-300 leading-relaxed">
            <p>
              ClipForge AI (&quot;we,&quot; &quot;our,&quot; or &quot;us&quot;) is committed to protecting your privacy. This Privacy Policy explains how we collect, use, store, and protect your personal information when you use our AI-powered video clipping, editing, and social media publishing platform, including integrations with Meta (Instagram) and Google (YouTube).
            </p>

            <div>
              <h2 className="text-lg font-bold text-white mb-2">1. Information We Collect</h2>
              <ul className="list-disc pl-5 space-y-1.5">
                <li><strong>Account Information:</strong> Your name, email address, hashed password, and language preferences when you register or sign in via email OTP or Google Sign-In.</li>
                <li><strong>Uploaded Media &amp; Generated Clips:</strong> Video files, audio tracks, transcripts, captions, and rendered short clips that you upload or create in your ClipForge AI workspace.</li>
                <li><strong>Connected Social Accounts (Instagram &amp; YouTube):</strong> When you explicitly authorize Instagram (via Meta Unified Login) or YouTube (via Google OAuth 2.0), we store your connected account ID, username/channel title, profile picture URL, and encrypted OAuth access/refresh tokens.</li>
                <li><strong>Usage &amp; Security Logs:</strong> Essential authentication timestamps and security rate-limiting records to protect your account against unauthorized access.</li>
              </ul>
            </div>

            <div>
              <h2 className="text-lg font-bold text-white mb-2">2. How We Use Your Information</h2>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>To transcribe, detect viral highlights, render vertical clips, and apply subtitles/branding as requested by you.</li>
                <li>To publish or schedule your rendered Reels and Shorts directly to your authorized Instagram Professional or YouTube accounts solely at your direction.</li>
                <li>To authenticate your session, enforce account security, and provide customer support.</li>
              </ul>
            </div>

            <div>
              <h2 className="text-lg font-bold text-white mb-2">3. Meta / Instagram API &amp; Unified Login Data Usage</h2>
              <p>
                When you click <strong>Connect Instagram</strong>, ClipForge AI uses Meta&apos;s official Unified Login (Facebook Login for Business) with permissions limited to <code className="text-pink-300">instagram_basic</code> and <code className="text-pink-300">instagram_content_publish</code>.
              </p>
              <ul className="list-disc pl-5 space-y-1.5 mt-2">
                <li>We only access your Instagram Professional (Business or Creator) account ID, username, and profile picture to display your connected channel, and publish Reels that you explicitly trigger or schedule.</li>
                <li>We never read private direct messages, post without your explicit action, or sell/transfer your Instagram data to third parties or data brokers.</li>
              </ul>
            </div>

            <div>
              <h2 className="text-lg font-bold text-white mb-2">4. Google &amp; YouTube API Services Compliance</h2>
              <p>
                ClipForge AI&apos;s use and transfer of information received from Google APIs adheres to the{" "}
                <a
                  href="https://developers.google.com/terms/api-services-user-data-policy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-indigo-400 underline hover:text-indigo-300"
                >
                  Google API Services User Data Policy
                </a>
                , including the Limited Use requirements.
              </p>
            </div>

            <div>
              <h2 className="text-lg font-bold text-white mb-2">5. No AI Model Training on User Media</h2>
              <p>
                Your raw video uploads, audio tracks, transcripts, and exported clips are processed strictly for your workspace and are never sold, mined, or used to train third-party or public AI models.
              </p>
            </div>

            <div>
              <h2 className="text-lg font-bold text-white mb-2">6. Data Security &amp; Token Encryption</h2>
              <p>
                All user passwords are hashed using bcrypt. All OAuth access and refresh tokens for Instagram and YouTube are encrypted at rest using authenticated symmetric encryption before being stored in our database, and are never exposed to client-side JavaScript or logs.
              </p>
            </div>

            <div>
              <h2 className="text-lg font-bold text-white mb-2">7. Data Retention &amp; Deletion Instructions</h2>
              <ul className="list-disc pl-5 space-y-1.5">
                <li><strong>Disconnect Social Accounts:</strong> You can disconnect your Instagram or YouTube account at any time in 1 click from <em>Dashboard &rarr; Social Channels</em>. Disconnecting immediately deletes your stored OAuth tokens from our database.</li>
                <li><strong>Delete Projects &amp; Clips:</strong> Deleting a project or clip permanently removes its database records and physical media files from disk.</li>
                <li><strong>Full Account Deletion:</strong> You can request complete deletion of your account and all associated data at any time by contacting us at <a href="mailto:support@clipforge.ai" className="text-indigo-400 underline">support@clipforge.ai</a>.</li>
              </ul>
            </div>

            <div>
              <h2 className="text-lg font-bold text-white mb-2">8. Contact Us</h2>
              <p>
                If you have questions about this Privacy Policy or wish to exercise your data privacy rights, please contact our team at{" "}
                <a href="mailto:support@clipforge.ai" className="text-indigo-400 underline">support@clipforge.ai</a>.
              </p>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
