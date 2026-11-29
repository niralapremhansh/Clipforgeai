import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    status: "healthy",
    environment: "production",
    model_size: "base",
    device: "cloud",
  });
}
