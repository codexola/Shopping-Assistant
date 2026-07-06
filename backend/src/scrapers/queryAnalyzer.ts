import { MARKETPLACES, type Country, type MarketplaceId } from "./marketplaces";

const JP_KEYWORDS = [
  "japan", "japanese", "tokyo", "rakuten", "amazon jp", "yahoo", "mercari",
  "zozotown", "zozo", "yen", "¥", "楽天", "日本",
];

const VN_KEYWORDS = [
  "vietnam", "vietnamese", "shopee", "lazada", "tiki", "sendo", "hanoi",
  "saigon", "đồng", "₫", "vn", "việt",
];

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  fashion: ["fashion", "clothes", "clothing", "shirt", "dress", "shoes", "sneakers", "apparel", "wear", "quần áo", "giày"],
  electronics: ["electronics", "phone", "laptop", "computer", "gadget", "điện tử", "smartphone"],
  beauty: ["beauty", "cosmetics", "makeup", "skincare", "mỹ phẩm", "son", "kem"],
  sports: ["sports", "running", "gym", "workout", "fitness", "thể thao"],
  home: ["home", "kitchen", "furniture", "living", "nhà cửa", "nội thất"],
  food: ["food", "grocery", "snack", "thực phẩm", "đồ ăn"],
  books: ["book", "books", "sách"],
  baby: ["baby", "kids", "children", "trẻ em", "mẹ và bé"],
};

export interface QueryAnalysis {
  countries: Country[];
  categories: string[];
  marketplaces: MarketplaceId[];
  searchTerms: string;
}

export function analyzeQuery(message: string, rewrittenQuery: string): QueryAnalysis {
  const combined = `${message} ${rewrittenQuery}`.toLowerCase();

  const countries: Country[] = [];
  if (JP_KEYWORDS.some((k) => combined.includes(k))) countries.push("JP");
  if (VN_KEYWORDS.some((k) => combined.includes(k))) countries.push("VN");
  if (countries.length === 0) countries.push("JP", "VN");

  const categories: string[] = [];
  for (const [cat, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    if (keywords.some((k) => combined.includes(k))) categories.push(cat);
  }
  if (categories.length === 0) categories.push("fashion", "electronics");

  let marketplaces: MarketplaceId[] = MARKETPLACES.filter((m) =>
    countries.includes(m.country)
  ).map((m) => m.id);

  for (const mp of MARKETPLACES) {
    if (combined.includes(mp.id.replace("_", " ")) || combined.includes(mp.name.toLowerCase())) {
      if (!marketplaces.includes(mp.id)) marketplaces.unshift(mp.id);
    }
  }

  marketplaces = marketplaces.slice(0, 4);

  return {
    countries,
    categories,
    marketplaces,
    searchTerms: rewrittenQuery || message,
  };
}
