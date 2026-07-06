import { randomUUID } from "crypto";
import type { CartItem } from "../types";

const sessions = new Set<string>();
const carts = new Map<string, Map<string, CartItem>>();

export function isMemoryMode(): boolean {
  return process.env.FITFIND_MEMORY_MODE === "true";
}

let memoryMode = false;

export function enableMemoryMode(): void {
  memoryMode = true;
  process.env.FITFIND_MEMORY_MODE = "true";
}

export function shouldUseMemory(): boolean {
  return memoryMode || isMemoryMode();
}

export function memoryGetOrCreateSession(sessionId?: string): string {
  if (sessionId && sessions.has(sessionId)) {
    return sessionId;
  }
  const id = randomUUID();
  sessions.add(id);
  carts.set(id, new Map());
  return id;
}

export function memoryGetCart(sessionId: string): CartItem[] {
  const cart = carts.get(sessionId);
  if (!cart) return [];
  return Array.from(cart.values());
}

export function memoryAddToCart(
  sessionId: string,
  item: Omit<CartItem, "quantity"> & { quantity?: number }
): CartItem[] {
  if (!carts.has(sessionId)) {
    sessions.add(sessionId);
    carts.set(sessionId, new Map());
  }
  const cart = carts.get(sessionId)!;
  const existing = cart.get(item.productId);
  const quantity = (existing?.quantity ?? 0) + (item.quantity ?? 1);
  cart.set(item.productId, { ...item, quantity });
  return memoryGetCart(sessionId);
}

export function memoryRemoveFromCart(sessionId: string, productId: string): CartItem[] {
  carts.get(sessionId)?.delete(productId);
  return memoryGetCart(sessionId);
}

export function memoryClearCart(sessionId: string): void {
  carts.get(sessionId)?.clear();
}

export function memoryGetCartTotal(sessionId: string): number {
  return memoryGetCart(sessionId).reduce((sum, i) => sum + i.price * i.quantity, 0);
}

export interface MemoryOrder {
  id: string;
  sessionId: string;
  items: CartItem[];
  totalJpy: number;
  usdtAmount: number;
  paymentMethod: "paypal" | "crypto";
  status: "pending" | "pending_crypto" | "completed";
  paypalOrderId?: string;
  cryptoTxHash?: string;
  createdAt: string;
}

const orders = new Map<string, MemoryOrder>();

export function memoryCreateOrder(order: MemoryOrder): string {
  orders.set(order.id, order);
  return order.id;
}

export function memoryGetOrder(orderId: string): MemoryOrder | null {
  return orders.get(orderId) ?? null;
}

export function memoryCompleteCryptoOrder(orderId: string, txHash: string): MemoryOrder | null {
  const order = orders.get(orderId);
  if (!order) return null;
  order.status = "completed";
  order.cryptoTxHash = txHash;
  return order;
}

export function memoryCompletePaypalOrder(paypalOrderId: string): MemoryOrder | null {
  for (const order of orders.values()) {
    if (order.paypalOrderId === paypalOrderId) {
      order.status = "completed";
      return order;
    }
  }
  return null;
}
