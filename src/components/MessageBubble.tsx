"use client";

import type { Product } from "@/lib/types";
import { ja } from "@/lib/i18n/ja";
import { APP_ICON } from "@/lib/branding";
import { highlightProducts } from "@/lib/highlightProducts";
import { ProductCard } from "./ProductCard";

interface MessageBubbleProps {
  role: "user" | "assistant";
  content: string;
  products?: Product[];
  isStreaming?: boolean;
  onProductView?: (product: Product) => void;
  onAddToCart?: (product: Product) => void;
  onProductHighlightClick?: (product: Product) => void;
}

function HighlightedContent({
  content,
  products,
  onProductHighlightClick,
}: {
  content: string;
  products: Product[];
  onProductHighlightClick?: (product: Product) => void;
}) {
  const parts = highlightProducts(content, products);

  return (
    <>
      {parts.map((part, i) =>
        part.product ? (
          <button
            key={i}
            onClick={() => onProductHighlightClick?.(part.product!)}
            className="font-semibold text-navy-light underline decoration-sakura decoration-2 underline-offset-2 transition hover:text-mint"
          >
            {part.text}
          </button>
        ) : (
          <span key={i}>{part.text}</span>
        )
      )}
    </>
  );
}

export function MessageBubble({
  role,
  content,
  products = [],
  isStreaming,
  onProductView,
  onAddToCart,
  onProductHighlightClick,
}: MessageBubbleProps) {
  const isUser = role === "user";

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div className={`w-full ${isUser ? "max-w-[88%] sm:max-w-[75%]" : "max-w-full sm:max-w-xl"}`}>
        <div
          className={`rounded-2xl px-4 py-3 sm:px-5 sm:py-3.5 ${
            isUser
              ? "rounded-br-md bg-gradient-to-br from-navy to-navy-light text-white shadow-soft"
              : "rounded-bl-md border border-navy/8 bg-white text-navy shadow-soft"
          }`}
        >
          {!isUser && (
            <div className="mb-2 flex items-center gap-2.5">
              <img
                src={APP_ICON}
                alt={ja.assistantLabel}
                width={28}
                height={28}
                className="h-7 w-7 shrink-0 rounded-xl object-cover shadow-sm"
              />
              <span className="text-xs font-semibold text-navy/55">{ja.assistantLabel}</span>
            </div>
          )}
          <p className="whitespace-pre-wrap text-sm leading-relaxed sm:text-[15px]">
            {isUser ? (
              content
            ) : (
              <HighlightedContent
                content={content}
                products={products}
                onProductHighlightClick={onProductHighlightClick}
              />
            )}
            {isStreaming && (
              <span className="ml-0.5 inline-block h-4 w-0.5 animate-pulse bg-navy/40" />
            )}
          </p>
        </div>

        {!isUser && products.length > 0 && (
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onView={onProductView}
                onAddToCart={onAddToCart}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
