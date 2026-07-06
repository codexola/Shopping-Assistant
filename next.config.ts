import type { NextConfig } from "next";

/**
 * Vercel production: set BACKEND_URL=http://103.179.45.111:4001
 * (FitFind API — port 4000 is used by another service on this VPS)
 *
 * Do NOT set NEXT_PUBLIC_API_URL — browser uses same-origin
 * rewrites to avoid mixed-content (HTTPS → HTTP) errors.
 */
const backendUrl = (process.env.BACKEND_URL ?? "http://localhost:4000").replace(/\/$/, "");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return [
      // Proxy all backend API routes to VPS (server-side, no mixed content)
      {
        source: "/api/chat",
        destination: `${backendUrl}/api/chat`,
      },
      {
        source: "/api/cart",
        destination: `${backendUrl}/api/cart`,
      },
      {
        source: "/api/cart/:path*",
        destination: `${backendUrl}/api/cart/:path*`,
      },
      {
        source: "/api/products",
        destination: `${backendUrl}/api/products`,
      },
      {
        source: "/api/products/:path*",
        destination: `${backendUrl}/api/products/:path*`,
      },
      {
        source: "/api/checkout",
        destination: `${backendUrl}/api/checkout`,
      },
      {
        source: "/api/checkout/:path*",
        destination: `${backendUrl}/api/checkout/:path*`,
      },
      {
        source: "/api/analytics",
        destination: `${backendUrl}/api/analytics`,
      },
      {
        source: "/api/scrape/:path*",
        destination: `${backendUrl}/api/scrape/:path*`,
      },
      {
        source: "/api/admin/:path*",
        destination: `${backendUrl}/api/admin/:path*`,
      },
      // /api/featured and /api/image-proxy handled by Next.js routes (with VPS fallback)
      // /health handled by Next.js route (proxies to VPS)
    ];
  },
};

export default nextConfig;
