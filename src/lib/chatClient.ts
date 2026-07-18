import type { ChatMessage, Product } from "./types";
import { apiFetch, apiStream } from "./api";
import { generateLocalChatResponse, streamLocalResponse } from "./localChat";

export interface ChatResult {
  text: string;
  products: Product[];
}

/**
 * Production (Vercel): prefer JSON chat — SSE through edge rewrites is flaky.
 * Localhost: try SSE first for nicer UX, then fall back to JSON.
 */
export async function sendChatMessage(
  message: string,
  history: ChatMessage[],
  onPartial?: (text: string, products: Product[]) => void
): Promise<ChatResult> {
  const preferStream =
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1");

  if (preferStream) {
    try {
      return await streamChat(message, history, onPartial);
    } catch {
      // fall through to JSON
    }
  }

  try {
    return await jsonChat(message, history, onPartial);
  } catch {
    if (!preferStream) {
      try {
        return await streamChat(message, history, onPartial);
      } catch {
        // fall through to local
      }
    }
  }

  return localChat(message, onPartial);
}

async function streamChat(
  message: string,
  history: ChatMessage[],
  onPartial?: (text: string, products: Product[]) => void
): Promise<ChatResult> {
  let fullText = "";
  let products: Product[] = [];
  let sawError = false;

  await apiStream(
    "/api/chat",
    { message, history, stream: true },
    (parsed) => {
      if (parsed.type === "metadata") {
        products = (parsed.products as Product[]) ?? [];
        onPartial?.(fullText, products);
      } else if (parsed.type === "text") {
        fullText += (parsed.content as string) ?? "";
        onPartial?.(fullText, products);
      } else if (parsed.type === "error") {
        sawError = true;
      }
    }
  );

  if (sawError && !fullText.trim()) {
    throw new Error("Stream error from API");
  }

  if (!fullText.trim() && products.length === 0) {
    throw new Error("Empty stream response");
  }

  return { text: fullText, products };
}

async function jsonChat(
  message: string,
  history: ChatMessage[],
  onPartial?: (text: string, products: Product[]) => void
): Promise<ChatResult> {
  const data = await apiFetch<{
    response: string;
    products?: Product[];
  }>("/api/chat", {
    method: "POST",
    body: JSON.stringify({ message, history, stream: false }),
  });

  const text = data.response ?? "";
  const products = data.products ?? [];

  if (!text.trim() && products.length === 0) {
    throw new Error("Empty JSON chat response");
  }

  onPartial?.(text, products);
  return { text, products };
}

async function localChat(
  message: string,
  onPartial?: (text: string, products: Product[]) => void
): Promise<ChatResult> {
  const local = generateLocalChatResponse(message);
  let fullText = "";

  await streamLocalResponse(local.text, (chunk) => {
    fullText += chunk;
    onPartial?.(fullText, local.products);
  });

  return { text: fullText, products: local.products };
}
