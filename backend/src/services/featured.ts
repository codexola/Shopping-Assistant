import { writeFileSync, readFileSync, existsSync, mkdirSync } from "fs";
import { join } from "path";
import { pool } from "../db/pool";
import type { Product } from "../types";

const CACHE_PATH = join(__dirname, "../../data/featured-cache.json");

export interface FeaturedCategoryGroup {
  slug: string;
  label: string;
  tag: string;
  products: Product[];
}

export interface FeaturedCache {
  updatedAt: string;
  categories: FeaturedCategoryGroup[];
}

function countImages(cache: FeaturedCache | null): number {
  if (!cache) return 0;
  return cache.categories.reduce(
    (n, c) => n + c.products.filter((p) => p.imageUrl).length,
    0
  );
}

function preferBetterCache(primary: FeaturedCache, fallback: FeaturedCache | null): FeaturedCache {
  if (!fallback || fallback.categories.length === 0) return primary;
  if (countImages(primary) >= countImages(fallback)) return primary;
  return { ...fallback, updatedAt: primary.updatedAt || fallback.updatedAt };
}

export async function saveFeaturedProducts(
  categorySlug: string,
  categoryLabel: string,
  categoryTag: string,
  products: Product[]
): Promise<void> {
  await pool.query(
    `DELETE FROM featured_products WHERE category_slug = $1`,
    [categorySlug]
  );

  for (let i = 0; i < products.length; i++) {
    const p = products[i];
    await pool.query(
      `INSERT INTO featured_products (
        id, category_slug, category_label, category_tag,
        name, description, price, currency, image_url, source_url,
        marketplace, marketplace_name, country, rank, scraped_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,NOW())
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        description = EXCLUDED.description,
        price = EXCLUDED.price,
        image_url = EXCLUDED.image_url,
        source_url = EXCLUDED.source_url,
        rank = EXCLUDED.rank,
        scraped_at = NOW()`,
      [
        p.id,
        categorySlug,
        categoryLabel,
        categoryTag,
        p.name,
        p.description,
        p.price,
        p.currency ?? "JPY",
        p.imageUrl ?? null,
        p.sourceUrl ?? null,
        p.marketplace ?? null,
        p.marketplaceName ?? null,
        p.country ?? null,
        i + 1,
      ]
    );

    await pool.query(
      `INSERT INTO products (id, name, description, price, category, tags, image_url,
         marketplace, marketplace_name, source_url, currency, country, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,NOW())
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name, description = EXCLUDED.description, price = EXCLUDED.price,
         image_url = COALESCE(EXCLUDED.image_url, products.image_url),
         source_url = EXCLUDED.source_url, updated_at = NOW()`,
      [
        p.id,
        p.name,
        p.description,
        p.price,
        p.category,
        p.tags,
        p.imageUrl ?? null,
        p.marketplace ?? null,
        p.marketplaceName ?? null,
        p.sourceUrl ?? null,
        p.currency ?? "JPY",
        p.country ?? null,
      ]
    );
  }
}

export async function getFeaturedProducts(): Promise<FeaturedCache> {
  const cached = loadCacheFile();

  try {
    const result = await pool.query<{
      category_slug: string;
      category_label: string;
      category_tag: string;
      id: string;
      name: string;
      description: string;
      price: string;
      currency: string;
      image_url: string | null;
      source_url: string | null;
      marketplace: string | null;
      marketplace_name: string | null;
      country: string | null;
      rank: number;
      scraped_at: Date;
    }>(
      `SELECT * FROM featured_products ORDER BY category_slug, rank ASC`
    );

    if (result.rows.length === 0) {
      return cached ?? { updatedAt: new Date().toISOString(), categories: [] };
    }

    const map = new Map<string, FeaturedCategoryGroup>();
    let latestScrape = new Date(0);

    for (const row of result.rows) {
      if (new Date(row.scraped_at) > latestScrape) latestScrape = new Date(row.scraped_at);

      if (!map.has(row.category_slug)) {
        map.set(row.category_slug, {
          slug: row.category_slug,
          label: row.category_label,
          tag: row.category_tag,
          products: [],
        });
      }

      map.get(row.category_slug)!.products.push({
        id: row.id,
        name: row.name,
        description: row.description,
        price: parseFloat(row.price),
        category: row.category_tag,
        tags: [row.category_tag, row.marketplace ?? ""].filter(Boolean),
        imageUrl: row.image_url ?? undefined,
        sourceUrl: row.source_url ?? undefined,
        marketplace: row.marketplace ?? undefined,
        marketplaceName: row.marketplace_name ?? undefined,
        currency: row.currency,
        country: row.country ?? undefined,
      });
    }

    const cache: FeaturedCache = {
      updatedAt: latestScrape.toISOString(),
      categories: Array.from(map.values()),
    };

    writeCacheFile(cache);
    return preferBetterCache(cache, cached);
  } catch {
    if (cached && cached.categories.length > 0) return cached;
    return { updatedAt: new Date().toISOString(), categories: [] };
  }
}

export function writeCacheFile(cache: FeaturedCache): void {
  try {
    const dir = join(__dirname, "../../data");
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2), "utf-8");
  } catch {
    // non-fatal
  }
}

export function loadCacheFile(): FeaturedCache | null {
  try {
    if (!existsSync(CACHE_PATH)) return null;
    return JSON.parse(readFileSync(CACHE_PATH, "utf-8")) as FeaturedCache;
  } catch {
    return null;
  }
}

export async function logTrendingRun(count: number, status: string): Promise<void> {
  try {
    await pool.query(
      `INSERT INTO trending_scrape_runs (products_count, status, completed_at)
       VALUES ($1, $2, NOW())`,
      [count, status]
    );
  } catch {
    // non-fatal
  }
}
