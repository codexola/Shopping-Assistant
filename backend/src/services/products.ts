import { readFileSync } from "fs";
import { join } from "path";
import { pool } from "../db/pool";
import type { Product, ScrapedProduct } from "../types";
import { loadCacheFile } from "./featured";

interface ProductRow {
  id: string;
  name: string;
  description: string;
  price: string;
  category: string;
  tags: string[];
  image_url: string | null;
  marketplace: string | null;
  marketplace_name: string | null;
  source_url: string | null;
  currency: string | null;
  country: string | null;
}

const PRODUCT_SELECT = `id, name, description, price, category, tags, image_url,
  marketplace, marketplace_name, source_url, currency, country`;

function rowToProduct(row: ProductRow): Product {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    price: parseFloat(row.price),
    category: row.category,
    tags: row.tags ?? [],
    imageUrl: row.image_url ?? undefined,
    marketplace: row.marketplace ?? undefined,
    marketplaceName: row.marketplace_name ?? undefined,
    sourceUrl: row.source_url ?? undefined,
    currency: row.currency ?? undefined,
    country: row.country ?? undefined,
  };
}

export async function getAllProducts(): Promise<Product[]> {
  const rows = await pool.query<ProductRow>(
    `SELECT ${PRODUCT_SELECT} FROM products ORDER BY updated_at DESC`
  );
  return rows.rows.map(rowToProduct);
}

export async function getProductById(id: string): Promise<Product | null> {
  try {
    const row = await pool.query<ProductRow>(
      `SELECT ${PRODUCT_SELECT} FROM products WHERE id = $1`,
      [id]
    );
    if (row.rows[0]) return rowToProduct(row.rows[0]);
  } catch {
    // fall through to cache
  }

  const cache = loadCacheFile();
  if (cache) {
    for (const category of cache.categories) {
      const found = category.products.find((p) => p.id === id);
      if (found) return found;
    }
  }

  return null;
}

export async function getProductsByIds(ids: string[]): Promise<Product[]> {
  if (ids.length === 0) return [];
  const rows = await pool.query<ProductRow>(
    `SELECT ${PRODUCT_SELECT} FROM products WHERE id = ANY($1)`,
    [ids]
  );
  return rows.rows.map(rowToProduct);
}

export function buildEmbeddingText(product: Product): string {
  const parts = [
    product.name,
    `Category: ${product.category}`,
    `Tags: ${product.tags.join(", ")}`,
    `Description: ${product.description}`,
  ];
  if (product.marketplaceName) parts.push(`Marketplace: ${product.marketplaceName}`);
  if (product.country) parts.push(`Country: ${product.country}`);
  return parts.join("\n");
}

export async function upsertProduct(product: Product): Promise<void> {
  await pool.query(
    `INSERT INTO products (id, name, description, price, category, tags, image_url,
       marketplace, marketplace_name, source_url, currency, country, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,NOW())
     ON CONFLICT (id) DO UPDATE SET
       name = EXCLUDED.name,
       description = EXCLUDED.description,
       price = EXCLUDED.price,
       category = EXCLUDED.category,
       tags = EXCLUDED.tags,
       image_url = EXCLUDED.image_url,
       marketplace = EXCLUDED.marketplace,
       marketplace_name = EXCLUDED.marketplace_name,
       source_url = EXCLUDED.source_url,
       currency = EXCLUDED.currency,
       country = EXCLUDED.country,
       updated_at = NOW()`,
    [
      product.id,
      product.name,
      product.description,
      product.price,
      product.category,
      product.tags,
      product.imageUrl ?? null,
      product.marketplace ?? null,
      product.marketplaceName ?? null,
      product.sourceUrl ?? null,
      product.currency ?? "USD",
      product.country ?? null,
    ]
  );
}

export async function upsertScrapedProducts(products: ScrapedProduct[]): Promise<number> {
  for (const product of products) {
    await upsertProduct(product);
  }
  return products.length;
}

export async function seedProductsFromJson(): Promise<number> {
  const jsonPath = join(__dirname, "../../../data/products.json");
  const products: Product[] = JSON.parse(readFileSync(jsonPath, "utf-8"));

  for (const product of products) {
    await upsertProduct(product);
  }

  return products.length;
}
