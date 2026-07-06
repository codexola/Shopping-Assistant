"use client";

import type { Product } from "@/lib/types";
import { formatPrice } from "@/lib/types";
import { ja } from "@/lib/i18n/ja";
import { ClientImage } from "./SafeImage";

interface ProductCardProps {
  product: Product;
  onView?: (product: Product) => void;
  onAddToCart?: (product: Product) => void;
}

const MARKETPLACE_FLAGS: Record<string, string> = {
  rakuten: "🇯🇵",
  amazon_jp: "🇯🇵",
  yahoo_jp: "🇯🇵",
  mercari: "🇯🇵",
  zozotown: "🇯🇵",
  shopee_vn: "🇻🇳",
  lazada_vn: "🇻🇳",
  tiki: "🇻🇳",
  sendo: "🇻🇳",
};

export function ProductCard({ product, onView, onAddToCart }: ProductCardProps) {
  const flag = product.marketplace ? MARKETPLACE_FLAGS[product.marketplace] ?? "🛍️" : "🛍️";

  return (
    <article className="product-card-3d flex flex-col overflow-hidden rounded-2xl border border-navy/8 bg-white shadow-soft">
      <div className="relative flex h-28 items-center justify-center overflow-hidden bg-gradient-to-br from-sky/80 to-navy/5 sm:h-32">
        {product.imageUrl ? (
          <ClientImage
            src={product.imageUrl}
            alt={product.name}
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="text-4xl">{flag}</span>
        )}
        {product.marketplaceName && (
          <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-navy shadow-sm">
            {flag} {product.marketplaceName}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        {!product.marketplaceName && (
          <span className="mb-1 text-[10px] font-medium uppercase tracking-wide text-navy/40">
            {product.category}
          </span>
        )}
        <h3 className="line-clamp-2 text-sm font-bold leading-snug text-navy sm:text-base">
          {product.name}
        </h3>
        <p className="mt-1 text-lg font-bold text-navy-light">
          {formatPrice(product.price, product.currency)}
        </p>
        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-navy/60 sm:text-sm">
          {product.description}
        </p>

        {product.tags.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {product.tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-sakura/25 px-2 py-0.5 text-[10px] font-medium text-navy"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        <div className="mt-auto flex gap-2 pt-3">
          <button
            onClick={() => onView?.(product)}
            className="btn-secondary flex-1 !min-h-[40px] !px-3 !py-2 !text-xs sm:!text-sm"
          >
            {product.sourceUrl ? ja.viewStore : ja.view}
          </button>
          <button
            onClick={() => onAddToCart?.(product)}
            className="btn-primary flex-1 !min-h-[40px] !px-3 !py-2 !text-xs sm:!text-sm"
          >
            {ja.addToCart}
          </button>
        </div>
      </div>
    </article>
  );
}
