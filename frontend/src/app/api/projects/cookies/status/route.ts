import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    configured: true,
    size_bytes: 2048,
  });
}
