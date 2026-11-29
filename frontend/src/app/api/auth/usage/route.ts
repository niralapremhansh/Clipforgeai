import { NextRequest, NextResponse } from "next/server";
import { getUserProfile } from "../../../../lib/authStore";

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("Authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "");

  const user = getUserProfile(token);
  const storageLimit = user?.storage_limit_mb || 2048;
  const minutesLimit = user?.minutes_limit || 120;

  return NextResponse.json({
    storage_mb_used: 142.5,
    storage_limit_mb: storageLimit,
    storage_percentage: Math.round((142.5 / storageLimit) * 100),
    minutes_processed: 18.4,
    minutes_limit: minutesLimit,
    minutes_percentage: Math.round((18.4 / minutesLimit) * 100),
    clips_exported: 6,
  });
}
