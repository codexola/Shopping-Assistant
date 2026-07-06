import { pool } from "../db/pool";
import type { CartItem } from "../types";
import {
  enableMemoryMode,
  shouldUseMemory,
  memoryGetOrCreateSession,
  memoryGetCart,
  memoryAddToCart,
  memoryRemoveFromCart,
  memoryClearCart,
  memoryGetCartTotal,
} from "./memoryStore";
import { getProductById } from "./products";

interface CartRow {
  product_id: string;
  name: string;
  price: string;
  quantity: number;
  image_url: string | null;
  source_url: string | null;
  marketplace: string | null;
  currency: string | null;
}

function isDbError(err: unknown): boolean {
  const code = (err as { code?: string })?.code;
  return code === "28P01" || code === "ECONNREFUSED" || code === "ENOTFOUND" || code === "3D000";
}

export async function getOrCreateSession(sessionId?: string): Promise<string> {
  if (shouldUseMemory()) {
    return memoryGetOrCreateSession(sessionId);
  }

  try {
    if (sessionId) {
      const existing = await pool.query(
        "SELECT id FROM sessions WHERE id = $1",
        [sessionId]
      );
      if (existing.rows[0]) {
        await pool.query(
          "UPDATE sessions SET last_active = NOW() WHERE id = $1",
          [sessionId]
        );
        return sessionId;
      }
    }

    const result = await pool.query(
      "INSERT INTO sessions (id) VALUES (uuid_generate_v4()) RETURNING id"
    );
    return result.rows[0].id as string;
  } catch (err) {
    if (isDbError(err)) {
      console.warn("[cart] PostgreSQL unavailable — using in-memory sessions");
      enableMemoryMode();
      return memoryGetOrCreateSession(sessionId);
    }
    throw err;
  }
}

export async function getCartItems(sessionId: string): Promise<CartItem[]> {
  if (shouldUseMemory()) return memoryGetCart(sessionId);

  try {
    const result = await pool.query<CartRow>(
      `SELECT c.product_id, p.name, p.price, c.quantity, p.image_url,
              p.source_url, p.marketplace, p.currency
       FROM cart_items c
       JOIN products p ON p.id = c.product_id
       WHERE c.session_id = $1
       ORDER BY c.created_at`,
      [sessionId]
    );

    return result.rows.map((row) => ({
      productId: row.product_id,
      name: row.name,
      price: parseFloat(row.price),
      quantity: row.quantity,
      imageUrl: row.image_url ?? undefined,
      sourceUrl: row.source_url ?? undefined,
      marketplace: row.marketplace ?? undefined,
      currency: row.currency ?? undefined,
    }));
  } catch (err) {
    if (isDbError(err)) {
      enableMemoryMode();
      return memoryGetCart(sessionId);
    }
    throw err;
  }
}

export async function addToCart(
  sessionId: string,
  productId: string,
  quantity = 1
): Promise<CartItem[]> {
  if (shouldUseMemory()) {
    const product = await getProductById(productId);
    if (!product) throw new Error("Product not found");
    return memoryAddToCart(sessionId, {
      productId,
      name: product.name,
      price: product.price,
      imageUrl: product.imageUrl,
      sourceUrl: product.sourceUrl,
      marketplace: product.marketplace,
      currency: product.currency,
      quantity,
    });
  }

  try {
    await pool.query(
      `INSERT INTO cart_items (session_id, product_id, quantity)
       VALUES ($1, $2, $3)
       ON CONFLICT (session_id, product_id)
       DO UPDATE SET quantity = cart_items.quantity + EXCLUDED.quantity`,
      [sessionId, productId, quantity]
    );
    return getCartItems(sessionId);
  } catch (err) {
    if (isDbError(err)) {
      enableMemoryMode();
      return addToCart(sessionId, productId, quantity);
    }
    throw err;
  }
}

export async function removeFromCart(
  sessionId: string,
  productId: string
): Promise<CartItem[]> {
  if (shouldUseMemory()) return memoryRemoveFromCart(sessionId, productId);

  try {
    await pool.query(
      "DELETE FROM cart_items WHERE session_id = $1 AND product_id = $2",
      [sessionId, productId]
    );
    return getCartItems(sessionId);
  } catch (err) {
    if (isDbError(err)) {
      enableMemoryMode();
      return memoryRemoveFromCart(sessionId, productId);
    }
    throw err;
  }
}

export async function clearCart(sessionId: string): Promise<void> {
  if (shouldUseMemory()) {
    memoryClearCart(sessionId);
    return;
  }

  try {
    await pool.query("DELETE FROM cart_items WHERE session_id = $1", [sessionId]);
  } catch (err) {
    if (isDbError(err)) {
      enableMemoryMode();
      memoryClearCart(sessionId);
      return;
    }
    throw err;
  }
}

export async function getCartTotal(sessionId: string): Promise<number> {
  if (shouldUseMemory()) return memoryGetCartTotal(sessionId);

  try {
    const result = await pool.query<{ total: string }>(
      `SELECT COALESCE(SUM(p.price * c.quantity), 0) AS total
       FROM cart_items c
       JOIN products p ON p.id = c.product_id
       WHERE c.session_id = $1`,
      [sessionId]
    );
    return parseFloat(result.rows[0]?.total ?? "0");
  } catch (err) {
    if (isDbError(err)) {
      enableMemoryMode();
      return memoryGetCartTotal(sessionId);
    }
    throw err;
  }
}
