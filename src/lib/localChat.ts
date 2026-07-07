import type { Product } from "./types";
import { getCachedFeatured, flattenFeaturedProducts } from "./featured";
import { featuredProducts } from "./i18n/ja";

function getDemoProducts(): Product[] {
  const cached = getCachedFeatured();
  if (cached && cached.categories.length > 0) {
    const live = flattenFeaturedProducts(cached);
    if (live.length > 0) return live;
  }

  return featuredProducts.map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    price: parseInt(p.price.replace(/[^\d]/g, ""), 10) || 5000,
    category: p.tag,
    tags: [p.tag, "デモ"],
    currency: "JPY",
    marketplaceName: "楽天市場",
    sourceUrl: "https://www.rakuten.co.jp/",
  }));
}

/** Extract searchable terms from Japanese/English mixed text */
function extractSearchTerms(message: string): string[] {
  const terms = new Set<string>();

  for (const word of message.split(/[\s、。！？,.]+/)) {
    const trimmed = word.trim().toLowerCase();
    if (trimmed.length >= 2) terms.add(trimmed);
  }

  const keywords = [
    "ランニング", "シューズ", "スニーカー", "ファッション", "電子", "ガジェット",
    "美容", "コスメ", "スポーツ", "パソコン", "pc", "楽天", "shopee", "zozotown",
    "lazada", "トレーニング", "ジョギング", "メンズ", "レディース", "万円",
  ];
  const lower = message.toLowerCase();
  for (const kw of keywords) {
    if (lower.includes(kw.toLowerCase())) terms.add(kw.toLowerCase());
  }

  return Array.from(terms);
}

function scoreProduct(product: Product, terms: string[]): number {
  const hay = `${product.name} ${product.description} ${product.category} ${product.tags.join(" ")}`.toLowerCase();
  let score = 0;
  for (const term of terms) {
    if (hay.includes(term)) score++;
  }
  return score;
}

/** バックエンド未接続時のローカル応答 */
export function generateLocalChatResponse(message: string): {
  text: string;
  products: Product[];
} {
  const lower = message.toLowerCase();
  const allProducts = getDemoProducts();
  const terms = extractSearchTerms(message);

  const scored = allProducts
    .map((p) => ({ product: p, score: scoreProduct(p, terms) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  const products = (scored.length > 0 ? scored.map((s) => s.product) : allProducts.slice(0, 4)).slice(0, 4);

  if (lower.includes("pc") || lower.includes("パソコン") || lower.includes("computer")) {
    return {
      text: `「${message}」についてですね。現在バックエンドAPIに接続できないため、デモモードで応答しています。${products[0]?.name ?? "電子機器"}などの関連商品をご確認ください。APIサーバー起動後、楽天・Amazonから実際の商品を検索できます。`,
      products,
    };
  }

  if (lower.includes("ランニング") || lower.includes("シューズ") || lower.includes("run")) {
    return {
      text: `「${message}」についてですね。デモモードのため、${products.map((p) => `「${p.name}」`).join("、")}などの関連商品を表示しています。バックエンド起動後は楽天・Shopeeからリアルタイム検索が可能です。`,
      products,
    };
  }

  return {
    text: `「${message}」について承りました。デモモードで応答しています。${products.map((p) => `「${p.name}」`).join("、")}などが関連する可能性があります。バックエンドを起動すると、楽天・Shopeeなどからリアルタイムで商品を検索できます。`,
    products,
  };
}

export async function streamLocalResponse(
  text: string,
  onChunk: (chunk: string) => void
): Promise<void> {
  for (const word of text.split(/(?<=。|、|！|？|\s)/)) {
    if (!word) continue;
    onChunk(word);
    await new Promise((r) => setTimeout(r, 30));
  }
}
