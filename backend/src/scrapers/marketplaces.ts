export type MarketplaceId =
  | "rakuten"
  | "amazon_jp"
  | "yahoo_jp"
  | "mercari"
  | "zozotown"
  | "shopee_vn"
  | "lazada_vn"
  | "tiki"
  | "sendo";

export type Country = "JP" | "VN";

export interface MarketplaceConfig {
  id: MarketplaceId;
  name: string;
  country: Country;
  flag: string;
  categoryUrl: string;
  categories: string[];
  currency: "JPY" | "VND" | "USD";
  searchUrl: (query: string) => string;
}

export const MARKETPLACES: MarketplaceConfig[] = [
  {
    id: "rakuten",
    name: "Rakuten (楽天市場)",
    country: "JP",
    flag: "🇯🇵",
    categoryUrl: "https://www.rakuten.co.jp/category/",
    categories: ["Fashion", "Electronics", "Food & beverages", "Cosmetics", "Home & living", "Sports & outdoor", "Baby & kids"],
    currency: "JPY",
    searchUrl: (q) => `https://search.rakuten.co.jp/search/mall/${encodeURIComponent(q)}/`,
  },
  {
    id: "amazon_jp",
    name: "Amazon Japan",
    country: "JP",
    flag: "🇯🇵",
    categoryUrl: "https://www.amazon.co.jp/gp/site-directory",
    categories: ["Electronics", "Fashion", "Home & Kitchen", "Books", "Beauty", "Grocery", "Toys & Games"],
    currency: "JPY",
    searchUrl: (q) => `https://www.amazon.co.jp/s?k=${encodeURIComponent(q)}`,
  },
  {
    id: "yahoo_jp",
    name: "Yahoo! Shopping Japan",
    country: "JP",
    flag: "🇯🇵",
    categoryUrl: "https://shopping.yahoo.co.jp/category/",
    categories: ["Fashion", "Electronics", "Food", "Home goods", "Health & beauty", "Sports & leisure"],
    currency: "JPY",
    searchUrl: (q) => `https://shopping.yahoo.co.jp/search?p=${encodeURIComponent(q)}`,
  },
  {
    id: "mercari",
    name: "Mercari",
    country: "JP",
    flag: "🇯🇵",
    categoryUrl: "https://www.mercari.com/jp/category/",
    categories: ["Fashion", "Electronics", "Hobby items", "Collectibles", "Home goods", "Books"],
    currency: "JPY",
    searchUrl: (q) => `https://www.mercari.com/jp/search/?keyword=${encodeURIComponent(q)}`,
  },
  {
    id: "zozotown",
    name: "ZOZOTOWN",
    country: "JP",
    flag: "🇯🇵",
    categoryUrl: "https://zozo.jp/category/",
    categories: ["Men's fashion", "Women's fashion", "Streetwear brands", "Luxury fashion", "Accessories"],
    currency: "JPY",
    searchUrl: (q) => `https://zozo.jp/search/?p_keyv=${encodeURIComponent(q)}`,
  },
  {
    id: "shopee_vn",
    name: "Shopee Vietnam",
    country: "VN",
    flag: "🇻🇳",
    categoryUrl: "https://shopee.vn/danh-muc-san-pham",
    categories: ["Electronics", "Fashion", "Home & living", "Beauty", "Health", "Baby & toys", "Groceries"],
    currency: "VND",
    searchUrl: (q) => `https://shopee.vn/search?keyword=${encodeURIComponent(q)}`,
  },
  {
    id: "lazada_vn",
    name: "Lazada Vietnam",
    country: "VN",
    flag: "🇻🇳",
    categoryUrl: "https://www.lazada.vn/danh-muc/",
    categories: ["Electronics", "Fashion", "Home appliances", "Beauty & health", "Sports", "Automotive", "Grocery"],
    currency: "VND",
    searchUrl: (q) => `https://www.lazada.vn/catalog/?q=${encodeURIComponent(q)}`,
  },
  {
    id: "tiki",
    name: "Tiki Vietnam",
    country: "VN",
    flag: "🇻🇳",
    categoryUrl: "https://tiki.vn/danh-muc-hang",
    categories: ["Books", "Electronics", "Home appliances", "Mother & baby", "Beauty", "Health products", "FMCG"],
    currency: "VND",
    searchUrl: (q) => `https://tiki.vn/search?q=${encodeURIComponent(q)}`,
  },
  {
    id: "sendo",
    name: "Sendo",
    country: "VN",
    flag: "🇻🇳",
    categoryUrl: "https://www.sendo.vn/danh-muc",
    categories: ["Fashion", "Electronics", "Home goods", "Health & beauty", "Daily essentials"],
    currency: "VND",
    searchUrl: (q) => `https://www.sendo.vn/tim-kiem?q=${encodeURIComponent(q)}`,
  },
];

export function getMarketplace(id: MarketplaceId): MarketplaceConfig | undefined {
  return MARKETPLACES.find((m) => m.id === id);
}
