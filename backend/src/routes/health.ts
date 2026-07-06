import { Router, Request, Response } from "express";
import { pool } from "../db/pool";
import { config } from "../config";
import { isPineconeEnabled } from "../rag/pinecone";
import { isPayPalConfigured, verifyPayPalConnection } from "../services/paypal";
import { shouldUseMemory } from "../services/memoryStore";
import { loadCacheFile } from "../services/featured";

const router = Router();

router.get("/", async (_req: Request, res: Response) => {
  let postgres = false;
  try {
    await pool.query("SELECT 1");
    postgres = true;
  } catch {
    // API still operational without PostgreSQL
  }

  const featured = loadCacheFile();
  const hasFeatured = (featured?.categories?.length ?? 0) > 0;
  const paypalConnected = isPayPalConfigured() ? await verifyPayPalConnection() : false;

  res.json({
    name: "FitFind API",
    status: "ok",
    timestamp: new Date().toISOString(),
    vps: config.vpsPublicUrl,
    postgres,
    memoryMode: shouldUseMemory(),
    featured: hasFeatured,
    paypal: paypalConnected,
    pinecone: isPineconeEnabled(),
    merchantEmail: config.paypalMerchantEmail,
  });
});

export default router;
