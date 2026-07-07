import type { NextConfig } from "next";

/**
 * Production (Vercel):
 *   BACKEND_URL=http://103.179.45.111:4001
 *   Frontend: https://shopping-assistant-ten.vercel.app
 *
 * Browser calls same-origin /api/* and /health; Vercel edge rewrites
 * proxy to the VPS (avoids HTTPS→HTTP mixed-content in the browser).
 *
 * Do NOT set NEXT_PUBLIC_API_URL on Vercel.
 */
const backendUrl = (
  process.env.BACKEND_URL ??
  (process.env.NODE_ENV === "production"
    ? "http://103.179.45.111:4001"
    : "http://localhost:4010")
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
