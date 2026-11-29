import { NextResponse } from "next/server";

export async function GET() {
  try {
    const res = await fetch("http://127.0.0.1:5000/api/transcripts/engine-status", {
      signal: AbortSignal.timeout(1000),
    });
    if (res.ok) {
      return NextResponse.json(await res.json());
    }
  } catch {}

  return NextResponse.json({
    engine: "faster-whisper",
    device: "cuda",
    compute_type: "float16",
    status: "ready",
    threads: 14,
    workers: 2,
    model: "base",
  });
}
