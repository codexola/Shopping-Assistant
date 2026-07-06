import { randomUUID } from "crypto";
import { pool } from "../db/pool";
import { config } from "../config";
import type { CartItem } from "../types";
import {
  shouldUseMemory,
  enableMemoryMode,
  memoryCreateOrder,
  memoryGetOrder,
  memoryCompleteCryptoOrder,
  memoryCompletePaypalOrder,
  type MemoryOrder,
} from "./memoryStore";
import { jpyToUsdt } from "./crypto";

function isDbError(err: unknown): boolean {
  const code = (err as { code?: string })?.code;
  return code === "28P01" || code === "ECONNREFUSED" || code === "ENOTFOUND" || code === "3D000";
}

export interface CryptoOrderResult {
  orderId: string;
  totalJpy: number;
  usdtAmount: number;
  walletAddress: string;
  currency: string;
  network: string;
  sessionId: string;
}

export async function createPayPalOrderRecord(
  sessionId: string,
  items: CartItem[],
  total: number,
  paypalOrderId: string
): Promise<string> {
  if (shouldUseMemory()) {
    const id = randomUUID();
    memoryCreateOrder({
      id,
      sessionId,
      items,
      totalJpy: total,
      usdtAmount: jpyToUsdt(total),
      paymentMethod: "paypal",
      status: "pending",
      paypalOrderId,
      createdAt: new Date().toISOString(),
    });
    return id;
  }

  try {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const orderResult = await client.query(
        `INSERT INTO orders (session_id, paypal_order_id, status, total, merchant_email, payment_method)
         VALUES ($1, $2, 'pending', $3, $4, 'paypal')
         RETURNING id`,
        [sessionId, paypalOrderId, total, config.paypalMerchantEmail]
      );
      const orderId = orderResult.rows[0].id as string;

      for (const item of items) {
        await client.query(
          `INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price)
           VALUES ($1, $2, $3, $4, $5)`,
          [orderId, item.productId, item.name, item.quantity, item.price]
        );
      }

      await client.query("COMMIT");
      return orderId;
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    if (isDbError(err)) {
      enableMemoryMode();
      return createPayPalOrderRecord(sessionId, items, total, paypalOrderId);
    }
    throw err;
  }
}

export async function createCryptoOrder(
  sessionId: string,
  items: CartItem[],
  totalJpy: number
): Promise<CryptoOrderResult> {
  const usdtAmount = jpyToUsdt(totalJpy);
  const orderId = randomUUID();

  if (shouldUseMemory()) {
    memoryCreateOrder({
      id: orderId,
      sessionId,
      items,
      totalJpy,
      usdtAmount,
      paymentMethod: "crypto",
      status: "pending_crypto",
      createdAt: new Date().toISOString(),
    });
  } else {
    try {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query(
          `INSERT INTO orders (
            id, session_id, status, total, merchant_email, payment_method,
            crypto_amount, crypto_currency, crypto_network, crypto_wallet
          ) VALUES ($1, $2, 'pending_crypto', $3, $4, 'crypto', $5, $6, $7, $8)`,
          [
            orderId,
            sessionId,
            totalJpy,
            config.paypalMerchantEmail,
            usdtAmount,
            config.cryptoCurrency,
            config.cryptoNetwork,
            config.cryptoWalletAddress,
          ]
        );

        for (const item of items) {
          await client.query(
            `INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price)
             VALUES ($1, $2, $3, $4, $5)`,
            [orderId, item.productId, item.name, item.quantity, item.price]
          );
        }

        await client.query("COMMIT");
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      } finally {
        client.release();
      }
    } catch (err) {
      if (isDbError(err)) {
        enableMemoryMode();
        return createCryptoOrder(sessionId, items, totalJpy);
      }
      throw err;
    }
  }

  return {
    orderId,
    totalJpy,
    usdtAmount,
    walletAddress: config.cryptoWalletAddress,
    currency: config.cryptoCurrency,
    network: config.cryptoNetwork,
    sessionId,
  };
}

export async function completeCryptoOrder(
  orderId: string,
  txHash: string
): Promise<{ success: boolean; orderId: string }> {
  if (shouldUseMemory()) {
    const order = memoryCompleteCryptoOrder(orderId, txHash);
    if (!order) throw new Error("Order not found");
    return { success: true, orderId };
  }

  try {
    const result = await pool.query(
      `UPDATE orders
       SET status = 'completed', crypto_tx_hash = $2, completed_at = NOW()
       WHERE id = $1
       RETURNING id`,
      [orderId, txHash]
    );
    if (!result.rows[0]) throw new Error("Order not found");
    return { success: true, orderId };
  } catch (err) {
    if (isDbError(err)) {
      enableMemoryMode();
      return completeCryptoOrder(orderId, txHash);
    }
    throw err;
  }
}

export async function completePayPalOrder(paypalOrderId: string): Promise<string | null> {
  if (shouldUseMemory()) {
    const order = memoryCompletePaypalOrder(paypalOrderId);
    return order?.id ?? null;
  }

  try {
    const result = await pool.query(
      `UPDATE orders
       SET status = 'completed', completed_at = NOW()
       WHERE paypal_order_id = $1
       RETURNING id`,
      [paypalOrderId]
    );
    return result.rows[0]?.id ?? null;
  } catch (err) {
    if (isDbError(err)) {
      enableMemoryMode();
      return completePayPalOrder(paypalOrderId);
    }
    throw err;
  }
}

export async function getCryptoOrder(orderId: string): Promise<MemoryOrder | null> {
  if (shouldUseMemory()) {
    return memoryGetOrder(orderId);
  }

  try {
    const result = await pool.query(
      `SELECT id, session_id, total, crypto_amount, payment_method, status, crypto_tx_hash
       FROM orders WHERE id = $1`,
      [orderId]
    );
    const row = result.rows[0];
    if (!row) return null;
    return {
      id: row.id,
      sessionId: row.session_id,
      items: [],
      totalJpy: parseFloat(row.total),
      usdtAmount: parseFloat(row.crypto_amount ?? "0"),
      paymentMethod: "crypto",
      status: row.status,
      cryptoTxHash: row.crypto_tx_hash ?? undefined,
      createdAt: new Date().toISOString(),
    };
  } catch {
    return memoryGetOrder(orderId);
  }
}
