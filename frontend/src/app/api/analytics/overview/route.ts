import { NextRequest, NextResponse } from "next/server";
import { proxyToBackend } from "../../../../lib/backendProxy";
import { getAnalyticsOverview } from "../../../../lib/projectStore";

export async function GET(req: NextRequest) {
  const proxied = await proxyToBackend(req, undefined, 10000);
  if (proxied) return proxied;

  return NextResponse.json(getAnalyticsOverview());
}
