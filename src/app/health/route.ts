import { NextResponse } from "next/server";

const BACKEND_URL = (process.env.BACKEND_URL ?? "http://localhost:4000").replace(/\/$/, "");

export async function GET() {
  try {
    const res = await fetch(`${BACKEND_URL}/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) {
      const data = await res.json();
      return NextResponse.json({ ...data, proxy: "vps" });
    }
  } catch {
    // VPS unreachable
  }

  return NextResponse.json({
    status: "degraded",
    timestamp: new Date().toISOString(),
    postgres: false,
    proxy: "fallback",
    message: "VPS backend unreachable. Check BACKEND_URL on Vercel.",
    backendUrl: process.env.BACKEND_URL ? "configured" : "missing",
  }, { status: 503 });
}
