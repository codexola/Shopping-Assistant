import { getMarketplace } from "./marketplaces";
import { FEATURED_CATEGORIES } from "./categories";
import { fetchHtml, parseProductsFromHtml, isValidProductName } from "./htmlParser";
import { saveFeaturedProducts, writeCacheFile, logTrendingRun, loadCacheFile } from "../services/featured";
import { upsertProductVectors } from "../rag/pinecone";
import type { Product, ScrapedProduct } from "../types";

const HOUR_MS = 60 * 60 * 1000;
let schedulerRunning = false;
let lastRunAt: Date | null = null;

async function scrapeCategoryProducts(
  searchQuery: string,
  marketplaceId: string,
  categoryLabel: string,
  maxProducts: number
): Promise<ScrapedProduct[]> {
  const marketplace = getMarketplace(marketplaceId as Parameters<typeof getMarketplace>[0]);
  if (!marketplace) return [];

  const searchUrl = marketplace.searchUrl(searchQuery);
  const html = await fetchHtml(searchUrl);

  if (!html) {
    console.warn(`[trending] No HTML for ${marketplaceId}: ${searchUrl}`);
    return [];
  }

  return parseProductsFromHtml(
    html,
    marketplace,
    searchUrl,
    searchQuery,
    categoryLabel,
    maxProducts
  );
}

function pickBestProducts(all: ScrapedProduct[], max: number): ScrapedProduct[] {
  const withImage = all.filter((p) => p.imageUrl && isValidProductName(p.name));
  const pool = withImage.length > 0 ? withImage : all.filter((p) => isValidProductName(p.name));
  const seen = new Set<string>();

  return pool
    .filter((p) => {
      const key = (p.sourceUrl || p.name).toLowerCase().slice(0, 60);
      if (seen.has(key)) return false;
      if (p.sourceUrl?.includes("/search") && !p.imageUrl) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => {
      const scoreA = (a.imageUrl ? 10 : 0) + (a.sourceUrl?.includes("/search") ? 0 : 5);
      const scoreB = (b.imageUrl ? 10 : 0) + (b.sourceUrl?.includes("/search") ? 0 : 5);
      return scoreB - scoreA;
    })
    .slice(0, max);
}

export async function runTrendingScrape(): Promise<number> {
  if (schedulerRunning) {
    console.log("[trending] Scrape already in progress, skipping");
    return 0;
  }

  schedulerRunning = true;
  console.log("[trending] Starting hourly category scrape...");
  let totalProducts = 0;
  const allForPinecone: ScrapedProduct[] = [];
  const cacheCategories: {
    slug: string;
    label: string;
    tag: string;
    products: Product[];
  }[] = [];

  try {
    for (const cat of FEATURED_CATEGORIES) {
      const scraped: ScrapedProduct[] = [];

      for (const mpId of cat.marketplaces) {
        try {
          const batch = await scrapeCategoryProducts(
            cat.searchQuery,
            mpId,
            cat.labelJa,
            cat.maxProducts
          );
          scraped.push(...batch);
          console.log(`[trending] ${cat.slug}/${mpId}: ${batch.length} products (${batch.filter((p) => p.imageUrl).length} with images)`);
        } catch (err) {
          console.warn(`[trending] Failed ${cat.slug}/${mpId}:`, (err as Error).message);
        }
      }

      const best = pickBestProducts(scraped, cat.maxProducts);
      const imageCount = best.filter((p) => p.imageUrl).length;

      const existing = loadCacheFile();
      const existingCat = existing?.categories.find((c) => c.slug === cat.slug);
      const existingImages = existingCat?.products.filter((p) => p.imageUrl).length ?? 0;

      const finalProducts =
        imageCount >= 2 || existingImages === 0
          ? best
          : (existingCat?.products ?? best);

      if (finalProducts.length > 0) {
        try {
          await saveFeaturedProducts(cat.slug, cat.labelJa, cat.tag, finalProducts);
        } catch (err) {
          console.warn(`[trending] DB save failed for ${cat.slug}, using cache only:`, (err as Error).message);
        }

        cacheCategories.push({
          slug: cat.slug,
          label: cat.labelJa,
          tag: cat.tag,
          products: finalProducts,
        });

        allForPinecone.push(...best);
        totalProducts += finalProducts.length;
      }
    }

    writeCacheFile({
      updatedAt: new Date().toISOString(),
      categories: cacheCategories,
    });

    if (allForPinecone.length > 0) {
      try {
        await upsertProductVectors(allForPinecone);
      } catch {
        console.warn("[trending] Pinecone sync skipped");
      }
    }

    await logTrendingRun(totalProducts, totalProducts > 0 ? "completed" : "partial");
    lastRunAt = new Date();
    console.log(`[trending] Done — ${totalProducts} products across ${cacheCategories.length} categories`);
  } catch (err) {
    await logTrendingRun(totalProducts, "failed");
    console.error("[trending] Scrape failed:", err);
  } finally {
    schedulerRunning = false;
  }

  return totalProducts;
}

export function startTrendingScheduler(): void {
  console.log("[trending] Scheduler started — runs every hour");

  runTrendingScrape().catch((err) =>
    console.error("[trending] Initial scrape error:", err)
  );

  setInterval(() => {
    runTrendingScrape().catch((err) =>
      console.error("[trending] Scheduled scrape error:", err)
    );
  }, HOUR_MS);
}

export function getLastTrendingRun(): Date | null {
  return lastRunAt;
}
