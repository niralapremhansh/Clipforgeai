import { NextRequest, NextResponse } from "next/server";
import { proxyToBackend } from "../../../../lib/backendProxy";

export async function GET(req: NextRequest) {
  const proxied = await proxyToBackend(req, "/api/chat/history", 15000);
  if (proxied) return proxied;
  return NextResponse.json({ starters: [], history: [] }, { status: 200 });
}
