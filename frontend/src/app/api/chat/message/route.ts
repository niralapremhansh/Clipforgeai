import { NextRequest, NextResponse } from "next/server";
import { proxyToBackend } from "../../../../lib/backendProxy";

export async function POST(req: NextRequest) {
  const proxied = await proxyToBackend(req, "/api/chat/message", 30000);
  if (proxied) return proxied;
  return NextResponse.json(
    { detail: "AI Assistant backend service is currently unreachable." },
    { status: 502 }
  );
}
