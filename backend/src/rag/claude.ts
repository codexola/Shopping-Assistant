import Anthropic from "@anthropic-ai/sdk";
import { config } from "../config";

const client = new Anthropic({ apiKey: config.anthropicApiKey });

export async function* streamResponse(
  prompt: string
): AsyncGenerator<string, void, unknown> {
  if (!config.anthropicApiKey) {
    const mock = generateMockResponse(prompt);
    for (const word of mock.split(" ")) {
      yield word + " ";
      await new Promise((r) => setTimeout(r, 25));
    }
    return;
  }

  const stream = await client.messages.stream({
    model: config.anthropicModel,
    max_tokens: 1024,
    messages: [{ role: "user", content: prompt }],
  });

  for await (const event of stream) {
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
      yield event.delta.text;
    }
  }
}

function generateMockResponse(prompt: string): string {
  const productMatches =
    prompt.match(/\d+\.\s+([^-]+)\s+-\s+[¥$]([\d,]+)/g) ??
    prompt.match(/\d+\.\s+([^-]+)\s+-/g);

  if (productMatches?.length) {
    const first = productMatches[0];
    const nameMatch = first.match(/\d+\.\s+([^-]+)\s+-/);
    const priceMatch = first.match(/[¥$]([\d,]+)/);
    const name = nameMatch?.[1]?.trim() ?? "おすすめ商品";
    const price = priceMatch?.[1] ?? "0";
    return `ご要望に基づき、「${name}」（¥${price}）をおすすめします。下の商品カードで詳細をご確認ください。`;
  }

  return "お探しの商品をお手伝いします。ランニングシューズ、ファッション、電子機器、美容製品など、ご希望とご予算を教えてください。";
}
