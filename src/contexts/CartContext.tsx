"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { CartItem } from "@/lib/types";
import { apiFetch, checkApiHealth } from "@/lib/api";

const CART_STORAGE_KEY = "fitfind_local_cart";

interface CartContextValue {
  items: CartItem[];
  total: number;
  loading: boolean;
  apiOnline: boolean;
  addItem: (productId: string, productName: string, price?: number, currency?: string) => Promise<void>;
  removeItem: (productId: string) => Promise<void>;
  refresh: () => Promise<void>;
}

const CartContext = createContext<CartContextValue | null>(null);

function loadLocalCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as CartItem[]) : [];
  } catch {
    return [];
  }
}

function saveLocalCart(items: CartItem[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
}

function calcTotal(items: CartItem[]) {
  return items.reduce((s, i) => s + i.price * i.quantity, 0);
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [apiOnline, setApiOnline] = useState(true);

  const applyCart = useCallback((cartItems: CartItem[]) => {
    setItems(cartItems);
    setTotal(calcTotal(cartItems));
    saveLocalCart(cartItems);
  }, []);

  const refresh = useCallback(async () => {
    const online = await checkApiHealth();
    setApiOnline(online);

    if (online) {
      try {
        const data = await apiFetch<{ items: CartItem[]; total: number }>("/api/cart");
        applyCart(data.items);
      } catch {
        applyCart(loadLocalCart());
      }
    } else {
      applyCart(loadLocalCart());
    }

    setLoading(false);
  }, [applyCart]);

  useEffect(() => {
    refresh();
    const interval = setInterval(() => {
      checkApiHealth().then(setApiOnline);
    }, 60_000);
    return () => clearInterval(interval);
  }, [refresh]);

  async function addItem(
    productId: string,
    productName: string,
    price = 0,
    currency?: string
  ) {
    if (apiOnline) {
      try {
        const data = await apiFetch<{ items: CartItem[]; total: number }>("/api/cart", {
          method: "POST",
          body: JSON.stringify({ productId, productName }),
        });
        applyCart(data.items);
        return;
      } catch {
        // fall through to local cart
      }
    }

    const existing = loadLocalCart();
    const idx = existing.findIndex((i) => i.productId === productId);
    let next: CartItem[];
    if (idx >= 0) {
      next = existing.map((i, n) =>
        n === idx ? { ...i, quantity: i.quantity + 1 } : i
      );
    } else {
      next = [
        ...existing,
        { productId, name: productName, price, quantity: 1, currency },
      ];
    }
    applyCart(next);
  }

  async function removeItem(productId: string) {
    if (apiOnline) {
      try {
        const data = await apiFetch<{ items: CartItem[]; total: number }>(
          `/api/cart/${productId}`,
          { method: "DELETE" }
        );
        applyCart(data.items);
        return;
      } catch {
        // fall through
      }
    }
    applyCart(loadLocalCart().filter((i) => i.productId !== productId));
  }

  return (
    <CartContext.Provider
      value={{ items, total, loading, apiOnline, addItem, removeItem, refresh }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
