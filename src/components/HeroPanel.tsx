"use client";

import { useEffect, useState } from "react";
import { ProductShowcase } from "./ProductShowcase";
import { ClientImage } from "./SafeImage";
import { ja } from "@/lib/i18n/ja";
import {
  fetchFeatured,
  getCachedFeatured,
  flattenFeaturedProducts,
} from "@/lib/featured";
import type { Product } from "@/lib/types";

export function HeroPanel() {
  const [heroProducts, setHeroProducts] = useState<Product[]>([]);
  const [heroIndex, setHeroIndex] = useState(0);

  useEffect(() => {
    const cached = getCachedFeatured();
    if (cached) {
      const withImages = flattenFeaturedProducts(cached).filter((p) => p.imageUrl);
      if (withImages.length > 0) setHeroProducts(withImages);
    }

    fetchFeatured()
      .then((data) => {
        const withImages = flattenFeaturedProducts(data).filter((p) => p.imageUrl);
        if (withImages.length > 0) setHeroProducts(withImages);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (heroProducts.length <= 1) return;
    const timer = setInterval(() => {
      setHeroIndex((i) => (i + 1) % heroProducts.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [heroProducts.length]);

  const hero = heroProducts[heroIndex];

  return (
    <div className="relative flex h-full flex-col">
      <div
        className="absolute inset-0 opacity-25 bg-cover bg-center"
        style={{ backgroundImage: "url('/images/japanese-pattern.svg')" }}
        aria-hidden
      />
      <div className="orb orb-sakura absolute left-[5%] top-[8%] h-24 w-24 sm:h-32 sm:w-32" aria-hidden />
      <div className="orb orb-mint absolute bottom-[15%] right-[5%] h-20 w-20 sm:h-28 sm:w-28" aria-hidden />

      <div className="relative z-10 flex flex-1 flex-col overflow-y-auto chat-scroll">
        <div className="p-5 sm:p-8 lg:p-10">
          <div className="animate-fade-in">
            <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-sakura/90">
              Japan × Vietnam
            </p>
            <h1 className="font-serif text-3xl font-bold leading-tight text-white sm:text-4xl lg:text-5xl float-gentle">
              {ja.appName}
            </h1>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-white/75 sm:text-base">
              {ja.tagline}
            </p>
            <p className="mt-2 text-xs text-white/50 sm:text-sm">{ja.heroSubtitle}</p>
          </div>

          {hero?.imageUrl && (
            <div className="mt-6 hidden overflow-hidden rounded-2xl shadow-card ring-1 ring-white/10 lg:block">
              <div className="relative aspect-[600/338] w-full bg-navy/40">
                <ClientImage
                  src={hero.imageUrl}
                  alt={hero.name}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-navy/80 via-transparent to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-4">
                  <p className="text-xs font-medium text-sakura/90">人気商品ピックアップ</p>
                  <p className="mt-0.5 line-clamp-1 text-sm font-bold text-white">{hero.name}</p>
                  {hero.marketplaceName && (
                    <p className="text-[10px] text-white/60">{hero.marketplaceName}</p>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="mt-6">
            <h2 className="mb-4 flex items-center gap-2 text-sm font-bold text-white/90">
              <span className="h-1 w-6 rounded-full bg-sakura" />
              {ja.featuredTitle}
            </h2>
            <ProductShowcase />
          </div>
        </div>
      </div>
    </div>
  );
}
