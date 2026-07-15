"use client";

import { useEffect, useState } from "react";
import { ClientImage } from "./SafeImage";
import { formatPrice, type Product } from "@/lib/types";
import {
  fetchFeatured,
  getCachedFeatured,
  type FeaturedCategory,
  type FeaturedResponse,
} from "@/lib/featured";
import { featuredProducts as staticFallback } from "@/lib/i18n/ja";
import { ja } from "@/lib/i18n/ja";
import { apiFetch } from "@/lib/api";

function resolveProductUrl(product: Product): string {
  if (product.sourceUrl) return product.sourceUrl;
  return `https://www.amazon.co.jp/s?k=${encodeURIComponent(product.name)}`;
}

function trackProductClick(product: Product): void {
  void apiFetch("/api/analytics", {
    method: "POST",
    body: JSON.stringify({
      type: "product_click",
      productId: product.id,
      productName: product.name,
    }),
  }).catch(() => {
    // non-blocking
  });
}

function formatUpdatedAt(iso: string | null): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString("ja-JP", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function staticToCategories(): FeaturedCategory[] {
  return staticFallback.map((p) => ({
    slug: p.id,
    label: p.name,
    tag: p.tag,
    products: [
      {
        id: p.id,
        name: p.name,
        description: p.description,
        price: parseInt(p.price.replace(/[^\d]/g, ""), 10) || 0,
        category: p.tag,
        tags: [p.tag],
        currency: "JPY",
      },
    ],
  }));
}

function ProductRow({
  product,
  tag,
  index,
}: {
  product: Product;
  tag: string;
  index: number;
}) {
  return (
    <a
      href={resolveProductUrl(product)}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => trackProductClick(product)}
      className="card-3d group relative block cursor-pointer overflow-hidden rounded-2xl border border-white/10 bg-white/8 p-3 backdrop-blur-sm transition-colors hover:border-sakura/30 hover:bg-white/12 focus:outline-none focus-visible:ring-2 focus-visible:ring-sakura/50"
      style={{ animationDelay: `${index * 0.08}s` }}
    >
      <div className="flex gap-3">
        <div className="relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-xl shadow-md ring-1 ring-white/15 sm:h-20 sm:w-20">
          {product.imageUrl ? (
            <ClientImage
              src={product.imageUrl}
              alt={product.name}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-sky/40 to-navy/30 text-2xl">
              🛍️
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-navy/50 to-transparent" />
          <span className="absolute bottom-1 left-1 rounded-md bg-sakura/95 px-1.5 py-0.5 text-[9px] font-bold text-navy">
            {tag}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="line-clamp-2 text-xs font-bold leading-snug text-white sm:text-sm">
              {product.name}
            </h3>
            <span className="shrink-0 rounded-lg bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-sakura">
              {formatPrice(product.price, product.currency)}
            </span>
          </div>
          {product.marketplaceName && (
            <p className="mt-0.5 text-[10px] text-white/45">{product.marketplaceName}</p>
          )}
          <p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-white/55 sm:text-[11px]">
            {product.description}
          </p>
          <span className="mt-1.5 inline-block text-[10px] font-medium text-sakura/90 group-hover:text-sakura">
            {ja.viewStore} →
          </span>
        </div>
      </div>
    </a>
  );
}

function SkeletonCard() {
  return (
    <div className="animate-pulse rounded-2xl border border-white/10 bg-white/5 p-3">
      <div className="flex gap-3">
        <div className="h-[72px] w-[72px] shrink-0 rounded-xl bg-white/10" />
        <div className="flex-1 space-y-2">
          <div className="h-3 w-3/4 rounded bg-white/10" />
          <div className="h-2 w-1/2 rounded bg-white/10" />
          <div className="h-2 w-full rounded bg-white/10" />
        </div>
      </div>
    </div>
  );
}

export function ProductShowcase() {
  const [data, setData] = useState<FeaturedResponse | null>(getCachedFeatured);
  const [loading, setLoading] = useState(!getCachedFeatured());

  useEffect(() => {
    let cancelled = false;

    fetchFeatured()
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch(() => {
        if (!cancelled && !data) {
          const cached = getCachedFeatured();
          if (cached && cached.categories.length > 0) {
            setData(cached);
          } else {
            setData({
              updatedAt: new Date().toISOString(),
              categories: staticToCategories(),
              lastScheduledRun: null,
            });
          }
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    const interval = setInterval(() => {
      fetchFeatured()
        .then((res) => {
          if (!cancelled) setData(res);
        })
        .catch(() => {});
    }, 60 * 60 * 1000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const categories =
    data && data.categories.length > 0 ? data.categories : staticToCategories();
  const updatedLabel = formatUpdatedAt(data?.updatedAt ?? null);

  return (
    <div className="space-y-5">
      {updatedLabel && (
        <p className="text-[10px] text-white/40">
          最終更新: {updatedLabel}
          {data?.lastScheduledRun ? " · 1時間ごとに自動更新" : ""}
        </p>
      )}

      {loading && !data ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : (
        categories.map((category) => (
          <section key={category.slug} className="space-y-2.5">
            <h3 className="flex items-center gap-2 text-xs font-bold text-white/80">
              <span className="h-0.5 w-4 rounded-full bg-sakura/70" />
              {category.label}
              <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[9px] font-medium text-white/50">
                {category.products.length}件
              </span>
            </h3>
            <div className="space-y-2">
              {category.products.map((product, i) => (
                <ProductRow
                  key={product.id}
                  product={product}
                  tag={category.tag}
                  index={i}
                />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
