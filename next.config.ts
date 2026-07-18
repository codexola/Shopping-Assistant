import type { NextConfig } from "next";

/**
 * Production (Vercel) — zero-config default:
 *   BACKEND_URL is baked into vercel.json and this fallback.
 *   Browser calls same-origin /api/* and /health; Next rewrites
 *   proxy to the VPS (avoids HTTPS→HTTP mixed-content).
 *
 * Do NOT set NEXT_PUBLIC_API_URL on Vercel.
 */
const PRODUCTION_BACKEND = "http://103.179.45.111:4001";

const backendUrl = (
  process.env.BACKEND_URL ??
  (process.env.NODE_ENV === "production" ? PRODUCTION_BACKEND : "http://localhost:4010")
).replace(/\/$/, "");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return [
      { source: "/health", destination: `${backendUrl}/health` },
      { source: "/api/:path*", destination: `${backendUrl}/api/:path*` },
    ];
  },
};

export default nextConfig;
