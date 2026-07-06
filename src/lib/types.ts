export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  tags: string[];
  imageUrl?: string;
  marketplace?: string;
  marketplaceName?: string;
  sourceUrl?: string;
  currency?: string;
  country?: string;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface CartItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  imageUrl?: string;
  sourceUrl?: string;
  marketplace?: string;
  currency?: string;
}

export function formatPrice(price: number, currency?: string): string {
  if (currency === "JPY") return `¥${Math.round(price).toLocaleString("ja-JP")}`;
  if (currency === "VND") return `${Math.round(price).toLocaleString("ja-JP")}₫`;
  return `¥${price.toLocaleString("ja-JP")}`;
}

export type AnalyticsEvent =
  | { type: "query"; message: string; rewrittenQuery?: string; productCount: number }
  | { type: "product_click"; productId: string; productName: string }
  | { type: "add_to_cart"; productId: string; productName: string }
  | { type: "checkout_start"; sessionId: string; total: number }
  | { type: "checkout_complete"; sessionId: string; orderId: string; total: number };
