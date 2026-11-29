import { NextRequest, NextResponse } from "next/server";
import { proxyToBackend } from "../../../../lib/backendProxy";
import { deleteProject, getProject } from "../../../../lib/projectStore";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const proxied = await proxyToBackend(req, undefined, 15000);
  if (proxied) return proxied;

  const { id } = await params;
  const cached = getProject(id);
  if (cached) {
    return NextResponse.json(cached);
  }

  return NextResponse.json({ detail: "Project not found" }, { status: 404 });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const proxied = await proxyToBackend(req, undefined, 15000);
  if (proxied) return proxied;

  const { id } = await params;
  const deleted = deleteProject(id);
  if (!deleted) {
    return NextResponse.json({ detail: "Project not found" }, { status: 404 });
  }
  return NextResponse.json({ message: "Project deleted successfully" });
}
