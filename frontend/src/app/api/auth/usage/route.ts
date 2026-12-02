import { NextRequest, NextResponse } from "next/server";
import { getUserProfile } from "../../../../lib/authStore";
import { proxyToBackend } from "../../../../lib/backendProxy";

export async function GET(req: NextRequest) {
  const proxied = await proxyToBackend(req, "/api/auth/usage", 15000);
  if (proxied) return proxied;

  const authHeader = req.headers.get("Authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "");

  const user = getUserProfile(token);
  const email = (user?.email || "").toLowerCase();
  const unlimited = user?.role === "admin" || email === "creator@gmail.com" || email === "creater@gmail.com";
  const storageLimit = unlimited ? -1 : (user?.storage_limit_mb || 2048);
  const minutesLimit = unlimited ? -1 : (user?.minutes_limit || 120);

  return NextResponse.json({
    storage_mb_used: 0,
    storage_limit_mb: storageLimit,
    storage_percentage: 0,
    minutes_processed: 0,
    minutes_limit: minutesLimit,
    minutes_percentage: 0,
    clips_exported: 0,
    is_unlimited: unlimited,
    subscription_tier: "free",
  });
}
