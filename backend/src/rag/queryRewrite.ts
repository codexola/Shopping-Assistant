import Anthropic from "@anthropic-ai/sdk";
import { config } from "../config";
import type { Product } from "../types";

const client = new Anthropic({ apiKey: config.anthropicApiKey });

export async function rewriteQuery(
  message: string,
  history: { role: string; content: string }[] = []
): Promise<string> {
  if (!config.anthropicApiKey) return expandQueryLocally(message);

  try {
    const response = await client.messages.create({
      model: config.anthropicModel,
      max_tokens: 150,
      messages: [
        {
          role: "user",
          content: `You rewrite vague shopping queries into specific product search queries for Japan & Vietnam e-commerce (Rakuten, Amazon JP, Shopee, Lazada, etc.).

Recent conversation:
${history.slice(-4).map((m) => `${m.role}: ${m.content}`).join("\n") || "(none)"}

User query: "${message}"

Reply with ONLY the rewritten search query (one line, no quotes).`,
        },
      ],
    });

    const block = response.content[0];
    if (block.type === "text" && block.text.trim()) return block.text.trim();
  } catch {
    // fallback
  }

  return expandQueryLocally(message);
}

function expandQueryLocally(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("japan") || lower.includes("rakuten") || lower.includes("楽天") || lower.includes("amazon")) {
    return "electronics fashion Japan";
  }
  if (lower.includes("vietnam") || lower.includes("shopee") || lower.includes("lazada") || lower.includes("ベトナム")) {
    return "electronics fashion Vietnam";
  }
  if (lower.includes("gym") || lower.includes("workout") || lower.includes("トレーニング")) {
    return "gym training shoes apparel workout gear";
  }
  if (lower.includes("run") || lower.includes("jog") || lower.includes("ランニング") || lower.includes("シューズ")) {
    return "running shoes sports";
  }
  if (lower.includes("cheap") || lower.includes("budget") || lower.includes("万円") || lower.includes("予算")) {
    return "budget affordable products";
  }
  if (lower.includes("fashion") || lower.includes("clothes") || lower.includes("ファッション") || lower.includes("zozotown")) {
    return "fashion clothing apparel";
  }
  if (lower.includes("美容") || lower.includes("コスメ") || lower.includes("beauty")) {
    return "beauty cosmetics skincare";
  }
  if (lower.includes("電子") || lower.includes("ガジェット") || lower.includes("electronics")) {
    return "electronics gadgets devices";
  }
  return message;
}

export async function rerankProducts(
  query: string,
  products: Product[],
  topN = 5
): Promise<Product[]> {
  if (products.length <= topN) return products;
  if (!config.anthropicApiKey) return products.slice(0, topN);

  try {
    const productList = products
      .map((p, i) => `${i + 1}. ${p.name} - $${p.price} - ${p.category} - ${p.description.slice(0, 80)}`)
      .join("\n");

    const response = await client.messages.create({
      model: config.anthropicModel,
      max_tokens: 50,
      messages: [
        {
          role: "user",
          content: `Given the query "${query}", rank these products by relevance. Reply with ONLY comma-separated product numbers for the top ${topN}.\n\n${productList}`,
        },
      ],
    });

    const block = response.content[0];
    if (block.type === "text") {
      const indices = block.text
        .match(/\d+/g)
        ?.map((n) => parseInt(n, 10) - 1)
        .filter((i) => i >= 0 && i < products.length);

      if (indices?.length) {
        const seen = new Set<number>();
        const reranked: Product[] = [];
        for (const i of indices) {
          if (!seen.has(i)) {
            seen.add(i);
            reranked.push(products[i]);
          }
        }
        for (const p of products) {
          if (reranked.length >= topN) break;
          if (!reranked.includes(p)) reranked.push(p);
        }
        return reranked.slice(0, topN);
      }
    }
  } catch {
    // fallback
  }

  return products.slice(0, topN);
}
