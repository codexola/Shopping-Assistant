import { NextResponse } from "next/server";

const BACKEND_URL = (process.env.BACKEND_URL ?? "http://localhost:4000").replace(/\/$/, "");

function isFitFindHealth(data: Record<string, unknown>): boolean {
  return data.status === "ok" || data.name === "FitFind API";
}

export async function GET() {
  if (!process.env.BACKEND_URL) {
    return NextResponse.json({
      status: "degraded",
      timestamp: new Date().toISOString(),
      proxy: "fallback",
      message: "BACKEND_URL not set on Vercel. Set BACKEND_URL=http://103.179.45.111:4001",
      backendUrl: "missing",
    }, { status: 503 });
  }

  try {
    const res = await fetch(`${BACKEND_URL}/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) {
      const data = (await res.json()) as Record<string, unknown>;
      if (isFitFindHealth(data)) {
        return NextResponse.json({ ...data, proxy: "vps" });
      }
      return NextResponse.json({
        status: "degraded",
        proxy: "wrong-service",
        message: `Port ${BACKEND_URL} is not FitFind API. Deploy FitFind on port 4001.`,
        received: data,
      }, { status: 503 });
    }
  } catch {
    // VPS unreachable
  }

  return NextResponse.json({
    status: "degraded",
    timestamp: new Date().toISOString(),
    postgres: false,
    proxy: "fallback",
    message: "FitFind VPS backend unreachable. Ensure API runs on port 4001.",
    backendUrl: "configured",
  }, { status: 503 });
}
