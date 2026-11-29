import { NextRequest, NextResponse } from "next/server";
import { proxyToBackend } from "../../../../lib/backendProxy";
import { getClips } from "../../../../lib/projectStore";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const proxied = await proxyToBackend(req, undefined, 15000);
  if (proxied) return proxied;

  const { id } = await params;
  return NextResponse.json(getClips(id));
}
