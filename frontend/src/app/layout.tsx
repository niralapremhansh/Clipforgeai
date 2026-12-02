import "./globals.css";
import { AuthProvider } from "../context/AuthContext";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "ClipForge AI | Turn Long Videos Into Viral Shorts In 60 Seconds",
  description: "Affordable AI-powered video repurposing SaaS inspired by ScaleReach.ai. Automatic highlight detection, animated subtitles, smart vertical reframing, and persistent social media scheduling for YouTube Shorts, Reels, and TikTok.",
  keywords: "ai video clipping, scalereach, youtube shorts, instagram reels, tiktok, video repurposing, captions, subtitles, speech to text, video editor",
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  alternates: { canonical: "/" },
  openGraph: {
    title: "ClipForge AI | Turn Long Videos Into Viral Shorts In 60 Seconds",
    description: "Automatic highlight detection, animated subtitles, smart vertical reframing, and social scheduling.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&family=Noto+Sans+Devanagari:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body suppressHydrationWarning className="min-h-screen bg-slate-950 text-slate-100 font-sans antialiased selection:bg-indigo-600 selection:text-white">
        <AuthProvider>
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
