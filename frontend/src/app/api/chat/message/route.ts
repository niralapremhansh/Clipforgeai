import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const { message } = await req.json();
    return NextResponse.json({
      id: `chat-${Date.now()}`,
      sender: "bot",
      text: `Thanks for asking about "${message || ""}". ClipForge AI automatically scans speech, detects highlights, generates animated captions, and crops videos into 9:16 vertical shorts.`,
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      { text: "ClipForge AI Assistant is standing by." },
      { status: 200 }
    );
  }
}
