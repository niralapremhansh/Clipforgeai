import { NextRequest, NextResponse } from "next/server";
import { proxyToBackend } from "../../../../lib/backendProxy";

export async function POST(req: NextRequest) {
  const proxied = await proxyToBackend(req, "/api/auth/register", 15000);
  if (proxied) return proxied;
  return NextResponse.json(
    { detail: "Registration service is currently unreachable." },
    { status: 502 }
  );
}
