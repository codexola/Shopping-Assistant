import type { MarketplaceId } from "./marketplaces";

export interface FeaturedCategoryConfig {
  slug: string;
  labelJa: string;
  tag: string;
  searchQuery: string;
  marketplaces: MarketplaceId[];
  maxProducts: number;
}

/** サイドバー表示用カテゴリ — 各1時間ごとにスクレイピング */
export const FEATURED_CATEGORIES: FeaturedCategoryConfig[] = [
  {
    slug: "running_shoes",
    labelJa: "ランニングシューズ",
    tag: "スポーツ",
    searchQuery: "ランニングシューズ 人気 売れ筋",
    marketplaces: ["amazon_jp", "rakuten"],
    maxProducts: 4,
  },
  {
    slug: "fashion",
    labelJa: "ストリートファッション",
    tag: "ファッション",
    searchQuery: "ストリートファッション 人気",
    marketplaces: ["rakuten", "amazon_jp", "zozotown"],
    maxProducts: 4,
  },
  {
    slug: "electronics",
    labelJa: "電子機器・ガジェット",
    tag: "家電",
    searchQuery: "人気 電子機器 ガジェット",
    marketplaces: ["yahoo_jp", "amazon_jp", "rakuten"],
    maxProducts: 4,
  },
  {
    slug: "beauty",
    labelJa: "美容・コスメ",
    tag: "ビューティー",
    searchQuery: "美容 コスメ 人気 売れ筋",
    marketplaces: ["rakuten", "amazon_jp", "lazada_vn"],
    maxProducts: 4,
  },
];
