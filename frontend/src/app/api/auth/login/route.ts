import { NextRequest, NextResponse } from "next/server";
import { proxyToBackend } from "../../../../lib/backendProxy";

export async function POST(req: NextRequest) {
  const proxied = await proxyToBackend(req, "/api/auth/login", 15000);
  if (proxied) return proxied;
  return NextResponse.json(
    { detail: "Authentication service is currently unreachable." },
    { status: 502 }
  );
}
