import { getMarketplace, MARKETPLACES } from "./marketplaces";
import { analyzeQuery } from "./queryAnalyzer";
import {
  fetchHtml,
  parseProductsFromHtml,
  generateFallbackProducts,
} from "./htmlParser";
import { upsertScrapedProducts } from "../services/products";
import { upsertProductVectors } from "../rag/pinecone";
import { logScrapeJob } from "./scrapeLog";
import type { Product, ScrapedProduct } from "../types";

export interface ScrapeResult {
  products: Product[];
  marketplaces: string[];
  scraped: number;
  source: "live" | "fallback" | "mixed";
}

async function scrapeMarketplace(
  marketplaceId: string,
  query: string,
  categories: string[]
): Promise<{ products: ScrapedProduct[]; live: boolean }> {
  const marketplace = getMarketplace(marketplaceId as Parameters<typeof getMarketplace>[0]);
  if (!marketplace) return { products: [], live: false };

  const searchUrl = marketplace.searchUrl(query);
  const html = await fetchHtml(searchUrl);

  if (html) {
    const parsed = parseProductsFromHtml(html, marketplace, searchUrl, query, categories[0] ?? "general", 4);
    if (parsed.length > 0) return { products: parsed, live: true };
  }

  return {
    products: generateFallbackProducts(marketplace, query, categories, 3),
    live: false,
  };
}

export async function scrapeForQuery(
  message: string,
  rewrittenQuery: string,
  sessionId?: string
): Promise<ScrapeResult> {
  const analysis = analyzeQuery(message, rewrittenQuery);
  const allScraped: ScrapedProduct[] = [];
  let anyLive = false;
  let anyFallback = false;

  const scrapePromises = analysis.marketplaces.map(async (mpId) => {
    try {
      const { products, live } = await scrapeMarketplace(mpId, analysis.searchTerms, analysis.categories);
      if (live) anyLive = true;
      else anyFallback = true;
      return products;
    } catch {
      anyFallback = true;
      const mp = getMarketplace(mpId);
      if (mp) return generateFallbackProducts(mp, analysis.searchTerms, analysis.categories, 2);
      return [];
    }
  });

  const results = await Promise.all(scrapePromises);
  for (const batch of results) {
    allScraped.push(...batch);
  }

  const unique = dedupeProducts(allScraped);

  if (unique.length > 0) {
    await upsertScrapedProducts(unique);
    try {
      await upsertProductVectors(unique);
    } catch (err) {
      console.warn("Pinecone upsert after scrape failed:", (err as Error).message);
    }
  }

  const status = anyLive && anyFallback ? "partial" : anyLive ? "completed" : unique.length > 0 ? "partial" : "failed";
  await logScrapeJob(sessionId, analysis.searchTerms, analysis.marketplaces, unique.length, status);

  return {
    products: unique,
    marketplaces: analysis.marketplaces.map((id) => MARKETPLACES.find((m) => m.id === id)?.name ?? id),
    scraped: unique.length,
    source: anyLive && anyFallback ? "mixed" : anyLive ? "live" : "fallback",
  };
}

function dedupeProducts(products: ScrapedProduct[]): ScrapedProduct[] {
  const seen = new Set<string>();
  return products.filter((p) => {
    const key = p.name.toLowerCase().slice(0, 60);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
