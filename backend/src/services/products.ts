import { readFileSync } from "fs";
import { join } from "path";
import { pool } from "../db/pool";
import { isDbError } from "../db/errors";
import type { Product, ScrapedProduct } from "../types";
import { loadCacheFile } from "./featured";
import { enableMemoryMode, shouldUseMemory } from "./memoryStore";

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

const memoryProducts = new Map<string, Product>();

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

function loadProductsFromFiles(): Product[] {
  const seen = new Set<string>();
  const products: Product[] = [];

  const cache = loadCacheFile();
  if (cache) {
    for (const category of cache.categories) {
      for (const product of category.products) {
        if (!seen.has(product.id)) {
          seen.add(product.id);
          products.push(product);
        }
      }
    }
  }

  if (products.length === 0) {
    const jsonPath = join(__dirname, "../../../data/products.json");
    const fromJson: Product[] = JSON.parse(readFileSync(jsonPath, "utf-8"));
    for (const product of fromJson) {
      if (!seen.has(product.id)) {
        seen.add(product.id);
        products.push(product);
      }
    }
  }

  return products;
}

function getMemoryProducts(): Product[] {
  if (memoryProducts.size === 0) {
    for (const product of loadProductsFromFiles()) {
      memoryProducts.set(product.id, product);
    }
  }
  return Array.from(memoryProducts.values());
}

function findInMemory(id: string): Product | null {
  return memoryProducts.get(id) ?? getMemoryProducts().find((p) => p.id === id) ?? null;
}

export async function getAllProducts(): Promise<Product[]> {
  if (shouldUseMemory()) return getMemoryProducts();

  try {
    const rows = await pool.query<ProductRow>(
      `SELECT ${PRODUCT_SELECT} FROM products ORDER BY updated_at DESC`
    );
    return rows.rows.map(rowToProduct);
  } catch (err) {
    if (isDbError(err)) {
      console.warn("[products] PostgreSQL unavailable — using file cache");
      enableMemoryMode();
      return getMemoryProducts();
    }
    throw err;
  }
}

export async function getProductById(id: string): Promise<Product | null> {
  if (shouldUseMemory()) return findInMemory(id);

  try {
    const row = await pool.query<ProductRow>(
      `SELECT ${PRODUCT_SELECT} FROM products WHERE id = $1`,
      [id]
    );
    if (row.rows[0]) return rowToProduct(row.rows[0]);
  } catch (err) {
    if (isDbError(err)) {
      enableMemoryMode();
      return findInMemory(id);
    }
  }

  const cache = loadCacheFile();
  if (cache) {
    for (const category of cache.categories) {
      const found = category.products.find((p) => p.id === id);
      if (found) return found;
    }
  }

  return findInMemory(id);
}

export async function getProductsByIds(ids: string[]): Promise<Product[]> {
  if (ids.length === 0) return [];

  if (shouldUseMemory()) {
    return ids.map((id) => findInMemory(id)).filter((p): p is Product => p !== null);
  }

  try {
    const rows = await pool.query<ProductRow>(
      `SELECT ${PRODUCT_SELECT} FROM products WHERE id = ANY($1)`,
      [ids]
    );
    return rows.rows.map(rowToProduct);
  } catch (err) {
    if (isDbError(err)) {
      enableMemoryMode();
      return getProductsByIds(ids);
    }
    throw err;
  }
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
  if (shouldUseMemory()) {
    memoryProducts.set(product.id, product);
    return;
  }

  try {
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
  } catch (err) {
    if (isDbError(err)) {
      console.warn("[products] PostgreSQL unavailable — storing in memory");
      enableMemoryMode();
      memoryProducts.set(product.id, product);
      return;
    }
    throw err;
  }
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
