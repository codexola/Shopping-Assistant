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

/** バックエンド未接続時のローカル応答 */
export function generateLocalChatResponse(message: string): {
  text: string;
  products: Product[];
} {
  const lower = message.toLowerCase();
  const allProducts = getDemoProducts();

  const matched = allProducts.filter((p) => {
    const hay = `${p.name} ${p.description} ${p.category} ${p.tags.join(" ")}`.toLowerCase();
    return message.split(/\s+/).some((w) => w.length > 2 && hay.includes(w.toLowerCase()));
  });

  const products = (matched.length > 0 ? matched : allProducts.slice(0, 4)).slice(0, 4);

  if (lower.includes("pc") || lower.includes("パソコン") || lower.includes("computer")) {
    return {
      text: `PCのご購入ですね。現在バックエンドAPIに接続できないため、デモモードで応答しています。サイドバーの人気商品や${products[0]?.name ?? "電子機器"}などの関連カテゴリをご確認ください。APIサーバー起動後、楽天・Amazonから実際の商品を検索できます。`,
      products,
    };
  }

  return {
    text: `ご質問ありがとうございます。デモモードで応答しています。${products.map((p) => `「${p.name}」`).join("、")}などが関連する可能性があります。バックエンド（localhost:4000）を起動すると、楽天・Shopeeなどからリアルタイムで商品を検索できます。`,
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
