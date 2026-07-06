import { config } from "../config";

export function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return true;
  if (config.nodeEnv === "development") return true;
  if (config.corsOrigins.includes(origin)) return true;
  if (config.allowVercelOrigins && /^https:\/\/[\w-]+\.vercel\.app$/.test(origin)) {
    return true;
  }
  return false;
}
