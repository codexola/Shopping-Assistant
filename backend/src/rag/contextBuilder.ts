import type { ChatMessage, Product } from "../types";

function formatPrice(product: Product): string {
  const c = product.currency ?? "USD";
  if (c === "JPY") return `¥${Math.round(product.price).toLocaleString("ja-JP")}`;
  if (c === "VND") return `${Math.round(product.price).toLocaleString("ja-JP")}₫`;
  return `$${product.price}`;
}

export function buildRAGPrompt(
  userQuery: string,
  products: Product[],
  history: ChatMessage[] = [],
  scrapedFrom: string[] = []
): string {
  const productContext =
    products.length > 0
      ? products
          .map(
            (p, i) =>
              `${i + 1}. ${p.name} - ${formatPrice(p)} - ${p.category}${p.marketplaceName ? ` (${p.marketplaceName})` : ""}\n   ${p.description}\n   タグ: ${p.tags.join(", ")}`
          )
          .join("\n\n")
      : "該当する商品が見つかりませんでした。";

  const historyContext =
    history.length > 0
      ? history
          .slice(-5)
          .map((m) => `${m.role === "user" ? "お客様" : "アシスタント"}: ${m.content}`)
          .join("\n")
      : "";

  const marketplaceNote =
    scrapedFrom.length > 0
      ? `\n以下のマーケットプレイスから自動取得しました: ${scrapedFrom.join("、")}。おすすめ時にマーケットプレイス名も記載してください。`
      : "";

  const fallbackNote =
    products.length === 0
      ? "\n注意: 商品が見つかりませんでした。日本（楽天、Amazon、メルカリ、ZOZOTOWN）またはベトナム（Shopee、Lazada、Tiki、Sendo）のどちらで、どのカテゴリをお探しかお尋ねください。"
      : "";

  return `あなたはFitFindのAIショッピングアシスタントです。日本・ベトナムのECマーケットプレイス（楽天、Amazon JP、Yahoo!ショッピング、メルカリ、ZOZOTOWN、Shopee、Lazada、Tiki、Sendo）から商品を集約しています。

重要: 必ず日本語で回答してください。

${historyContext ? `最近の会話:\n${historyContext}\n\n` : ""}お客様の質問: 「${userQuery}」

関連商品（自動スクレイピング + カタログ検索）:
${productContext}
${marketplaceNote}
${fallbackNote}

回答のルール:
- 上記リストの商品を具体的におすすめする
- 商品名・価格・マーケットプレイスを明確に記載（例：「楽天のNikeシューズ（¥5,980）」）
- FitFindカート（PayPal決済）または元のマーケットプレイスリンクで購入可能
- 予算の指定があれば、その範囲内の商品のみ提案
- 簡潔に2〜4文で回答
- リストにない商品を捏造しない`;
}
