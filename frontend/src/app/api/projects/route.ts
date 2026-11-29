import { NextRequest, NextResponse } from "next/server";
import { proxyToBackend } from "../../../lib/backendProxy";
import { listProjects } from "../../../lib/projectStore";

export async function GET(req: NextRequest) {
  const proxied = await proxyToBackend(req, "/api/projects/", 15000);
  if (proxied) return proxied;

  // Cloud Fallback from durable projectStore
  const sp = req.nextUrl.searchParams;
  const search = sp.get("search") || undefined;
  const status_filter = sp.get("status_filter") || undefined;
  const limit = Number(sp.get("limit") || 20);
  const offset = Number(sp.get("offset") || 0);

  // Extract user ID from token if present to scope projects
  let userId: string | undefined;
  const authHeader = req.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    try {
      const token = authHeader.substring(7);
      const parts = token.split(".");
      if (parts.length >= 2) {
        const payloadStr = Buffer.from(parts[parts.length === 3 ? 1 : 0], "base64url").toString("utf-8");
        const payload = JSON.parse(payloadStr);
        userId = payload.sub || payload.id;
      }
    } catch {}
  }

  return NextResponse.json(listProjects({ search, status_filter, limit, offset, user_id: userId }));
}
