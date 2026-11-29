import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    messages: [
      {
        id: "welcome-1",
        sender: "bot",
        text: "Hello! I am your ClipForge AI Assistant. How can I help you produce viral video clips today?",
        timestamp: new Date().toISOString(),
      },
    ],
  });
}
