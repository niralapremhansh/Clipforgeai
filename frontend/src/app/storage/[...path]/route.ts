import { NextRequest, NextResponse } from "next/server";
import { proxyToBackend } from "../../../lib/backendProxy";

export async function GET(req: NextRequest) {
  const proxied = await proxyToBackend(req, req.nextUrl.pathname, 60000);
  if (proxied) return proxied;
  return NextResponse.json({ detail: "Media file unavailable in cloud preview" }, { status: 404 });
}
