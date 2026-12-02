import { NextRequest, NextResponse } from "next/server";
import { proxyToBackend } from "../../../../lib/backendProxy";

export async function POST(req: NextRequest) {
  const proxied = await proxyToBackend(req, "/api/auth/google-login", 10000);
  if (proxied) {
    return proxied;
  }
  return NextResponse.json(
    { detail: "Backend unavailable to verify Google token." },
    { status: 502 }
  );
}
