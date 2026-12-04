import { NextRequest, NextResponse } from "next/server";
import { proxyToBackend } from "../../../../lib/backendProxy";

async function handleCookies(req: NextRequest) {
  const proxied = await proxyToBackend(req, "/api/projects/cookies", 30000);
  if (proxied) return proxied;
  return NextResponse.json(
    { detail: "Backend unavailable for cookies" },
    { status: 503 }
  );
}

export const GET = handleCookies;
export const POST = handleCookies;
export const DELETE = handleCookies;
