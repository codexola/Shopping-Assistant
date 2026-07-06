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

export interface ScrapedProduct extends Product {
  marketplace: string;
  marketplaceName: string;
  sourceUrl: string;
  currency: string;
  country: string;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface SearchResult {
  product: Product;
  score: number;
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

export type AnalyticsEvent =
  | { type: "query"; message: string; rewrittenQuery?: string; productCount: number; sessionId?: string; scraped?: number }
  | { type: "product_click"; productId: string; productName: string; sessionId?: string }
  | { type: "add_to_cart"; productId: string; productName: string; sessionId?: string }
  | { type: "checkout_start"; sessionId: string; total: number }
  | { type: "checkout_complete"; sessionId: string; orderId: string; total: number }
  | { type: "scrape"; query: string; productsFound: number; marketplaces: string[] };
