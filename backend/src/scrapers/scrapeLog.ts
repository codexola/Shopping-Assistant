import { pool } from "../db/pool";
import { isDbError } from "../db/errors";
import type { MarketplaceId } from "./marketplaces";
import type { ScrapedProduct } from "../types";

export async function logScrapeJob(
  sessionId: string | undefined,
  query: string,
  marketplaces: MarketplaceId[],
  productsFound: number,
  status: "completed" | "failed" | "partial"
): Promise<void> {
  try {
    await pool.query(
      `INSERT INTO scrape_jobs (session_id, query, marketplaces, products_found, status)
       VALUES ($1, $2, $3, $4, $5)`,
      [sessionId ?? null, query, marketplaces, productsFound, status]
    );
  } catch (err) {
    if (!isDbError(err)) throw err;
    // non-fatal when PostgreSQL is unavailable
  }
}

export async function getRecentScrapeJobs(limit = 20) {
  const result = await pool.query(
    `SELECT id, query, marketplaces, products_found, status, created_at
     FROM scrape_jobs ORDER BY created_at DESC LIMIT $1`,
    [limit]
  );
  return result.rows;
}
