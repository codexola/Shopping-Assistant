import Anthropic from "@anthropic-ai/sdk";
import { config } from "../config";

const client = new Anthropic({ apiKey: config.anthropicApiKey });

/** Skip Anthropic for a while after billing/auth failures (avoids multi-second delays). */
let anthropicCooldownUntil = 0;

function isBillingOrAuthError(err: unknown): boolean {
  const msg = (err as Error)?.message ?? String(err);
  return (
    msg.includes("credit balance") ||
    msg.includes("billing") ||
    msg.includes("authentication") ||
    msg.includes("invalid x-api-key") ||
    msg.includes("401") ||
    msg.includes("403")
  );
}

async function* streamMock(
  prompt: string
): AsyncGenerator<string, void, unknown> {
  const mock = generateMockResponse(prompt);
  for (const segment of mock.split(/(?<=。|、|！|？)/)) {
    if (!segment) continue;
    yield segment;
    await new Promise((r) => setTimeout(r, 15));
  }
}

export async function* streamResponse(
  prompt: string
): AsyncGenerator<string, void, unknown> {
  if (!config.anthropicApiKey || Date.now() < anthropicCooldownUntil) {
    yield* streamMock(prompt);
    return;
  }

  let received = false;
  try {
    const stream = await client.messages.stream({
      model: config.anthropicModel,
      max_tokens: 1024,
      messages: [{ role: "user", content: prompt }],
    });

    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        received = true;
        yield event.delta.text;
      }
    }
  } catch (err) {
    console.warn(
      `[claude] Anthropic API unavailable — falling back to mock response: ${(err as Error).message}`
    );
    if (isBillingOrAuthError(err)) {
      anthropicCooldownUntil = Date.now() + 30 * 60 * 1000;
      console.warn("[claude] Entering 30m mock cooldown after billing/auth error");
    }
    if (!received) yield* streamMock(prompt);
    return;
  }

  if (!received) yield* streamMock(prompt);
}

function formatPrice(price: string, currency?: string): string {
  if (currency === "JPY" || price.includes("¥")) return `¥${price.replace(/[^\d]/g, "")}`;
  return `$${price}`;
}

function extractUserQuery(prompt: string): string {
  const match = prompt.match(/お客様の質問: 「([^」]+)」/);
  return match?.[1]?.trim() ?? "";
}

function extractProducts(prompt: string): { name: string; price: string; marketplace?: string }[] {
  const products: { name: string; price: string; marketplace?: string }[] = [];
  const pattern = /\d+\.\s+([^-\n]+?)\s+-\s+([¥$][\d,]+)(?:\s+-\s+[^(\n]+)?(?:\s+\(([^)]+)\))?/g;

  for (const match of prompt.matchAll(pattern)) {
    products.push({
      name: match[1].trim(),
      price: match[2].replace(/[^\d,]/g, ""),
      marketplace: match[3]?.trim(),
    });
  }

  return products;
}

function generateMockResponse(prompt: string): string {
  const userQuery = extractUserQuery(prompt);
  const products = extractProducts(prompt);

  if (products.length > 0) {
    const top = products.slice(0, 3);
    const list = top
      .map((p) => {
        const store = p.marketplace ? `${p.marketplace}の` : "";
        return `「${store}${p.name}」（${formatPrice(p.price)}）`;
      })
      .join("、");

    if (userQuery) {
      return `「${userQuery}」について調べました。${list}がおすすめです。下の商品カードから詳細をご確認いただき、カートに追加してお支払いいただけます。`;
    }

    return `${list}が見つかりました。ご予算や用途に合わせてお選びください。`;
  }

  if (userQuery) {
    return `「${userQuery}」について承りました。該当する商品をマーケットプレイスから検索中です。もう少し詳しく（予算・ブランド・用途など）教えていただければ、より適切な商品をご提案できます。`;
  }

  return "お探しの商品をお手伝いします。商品名・予算・用途を教えてください。";
}
