"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import type { ChatMessage, Product } from "@/lib/types";
import { formatPrice } from "@/lib/types";
import { apiFetch, apiStream } from "@/lib/api";
import { generateLocalChatResponse, streamLocalResponse } from "@/lib/localChat";
import { useCart } from "@/contexts/CartContext";
import { ja } from "@/lib/i18n/ja";
import { MessageBubble } from "./MessageBubble";
import { ChatInput } from "./ChatInput";

interface DisplayMessage extends ChatMessage {
  id: string;
  products?: Product[];
  isStreaming?: boolean;
}

export function ChatWindow() {
  const { addItem, apiOnline } = useCart();
  const [messages, setMessages] = useState<DisplayMessage[]>([
    { id: "welcome", role: "assistant", content: ja.welcome },
  ]);
  const [loading, setLoading] = useState(false);
  const [isLocalhost, setIsLocalhost] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIsLocalhost(
      window.location.hostname === "localhost" ||
        window.location.hostname === "127.0.0.1"
    );
  }, []);

  const scrollToBottom = useCallback(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  async function trackEvent(event: Record<string, string | undefined>) {
    try {
      await apiFetch("/api/analytics", {
        method: "POST",
        body: JSON.stringify(event),
      });
    } catch {
      // non-blocking
    }
  }

  async function handleSend(message: string) {
    const userMsg: DisplayMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: message,
    };

    const assistantId = `assistant-${Date.now()}`;
    const history: ChatMessage[] = messages
      .filter((m) => m.id !== "welcome")
      .map(({ role, content }) => ({ role, content }));

    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: assistantId, role: "assistant", content: "", products: [], isStreaming: true },
    ]);
    setLoading(true);

    try {
      let fullText = "";
      let products: Product[] = [];

      await apiStream(
        "/api/chat",
        { message, history, stream: true },
        (parsed) => {
          if (parsed.type === "metadata") {
            products = (parsed.products as Product[]) ?? [];
          } else if (parsed.type === "text") {
            fullText += parsed.content as string;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, content: fullText, products } : m
              )
            );
          }
        }
      );

      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? { ...m, content: fullText, products, isStreaming: false }
            : m
        )
      );
    } catch {
      if (apiOnline) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? { ...m, content: ja.errorApi, products: [], isStreaming: false }
              : m
          )
        );
      } else {
        const local = generateLocalChatResponse(message);
        const products = local.products;
        let fullText = "";

        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, products, isStreaming: true } : m
          )
        );

        await streamLocalResponse(local.text, (chunk) => {
          fullText += chunk;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, content: fullText, products } : m
            )
          );
        });

        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? { ...m, content: fullText, products, isStreaming: false }
              : m
          )
        );
      }
    } finally {
      setLoading(false);
    }
  }

  function handleProductView(product: Product) {
    trackEvent({ type: "product_click", productId: product.id, productName: product.name });
    if (product.sourceUrl) {
      window.open(product.sourceUrl, "_blank", "noopener,noreferrer");
    }
  }

  async function handleAddToCart(product: Product) {
    try {
      await addItem(product.id, product.name, product.price, product.currency);
      trackEvent({ type: "add_to_cart", productId: product.id, productName: product.name });
      setMessages((prev) => [
        ...prev,
        {
          id: `cart-${Date.now()}`,
          role: "assistant",
          content: ja.addedToCart(
            product.name,
            formatPrice(product.price, product.currency),
            product.marketplaceName
          ),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `cart-err-${Date.now()}`,
          role: "assistant",
          content: "カートへの追加に失敗しました。再度お試しください。",
        },
      ]);
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      {apiOnline === false && (
        <div className="shrink-0 border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs text-amber-800">
          {isLocalhost ? (
            <>
              {ja.demoBannerLocal}{" "}
              <code className="rounded bg-amber-100 px-1">npm run dev:all</code>
            </>
          ) : (
            ja.demoBannerProduction
          )}
        </div>
      )}

      <div className="chat-scroll flex-1 overflow-y-auto px-3 py-4 sm:px-5 sm:py-6">
        <div className="mx-auto flex max-w-2xl flex-col gap-4 sm:gap-5">
          {messages.map((msg) => (
            <div key={msg.id} className="animate-slide-up">
              <MessageBubble
                role={msg.role}
                content={msg.content}
                products={msg.products}
                isStreaming={msg.isStreaming}
                onProductView={handleProductView}
                onAddToCart={handleAddToCart}
                onProductHighlightClick={(p) => {
                  handleProductView(p);
                  handleAddToCart(p);
                }}
              />
            </div>
          ))}
          {loading && messages[messages.length - 1]?.content === "" && (
            <div className="flex w-fit items-center gap-2 rounded-2xl bg-white/80 px-4 py-3 shadow-soft">
              <span className="typing-dot h-2 w-2 rounded-full bg-navy/50" />
              <span className="typing-dot h-2 w-2 rounded-full bg-navy/50" />
              <span className="typing-dot h-2 w-2 rounded-full bg-navy/50" />
              <span className="text-xs text-navy/50">{ja.typing}</span>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      <div className="relative z-30 shrink-0 pb-[calc(var(--tabbar-h)+var(--safe-bottom))] lg:z-auto lg:pb-0">
        <ChatInput onSend={handleSend} disabled={loading} />
      </div>
    </div>
  );
}
