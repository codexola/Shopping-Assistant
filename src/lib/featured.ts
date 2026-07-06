import type { Product } from "./types";
import { apiFetch } from "./api";

export interface FeaturedCategory {
  slug: string;
  label: string;
  tag: string;
  products: Product[];
}

export interface FeaturedResponse {
  updatedAt: string;
  categories: FeaturedCategory[];
  lastScheduledRun: string | null;
}

const CACHE_KEY = "fitfind_featured_cache";

export function cacheFeatured(data: FeaturedResponse): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    // quota exceeded
  }
}

export function getCachedFeatured(): FeaturedResponse | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as FeaturedResponse) : null;
  } catch {
    return null;
  }
}

export function flattenFeaturedProducts(data: FeaturedResponse): Product[] {
  return data.categories.flatMap((c) => c.products);
}

export async function fetchFeatured(): Promise<FeaturedResponse> {
  const data = await apiFetch<FeaturedResponse>("/api/featured");
  cacheFeatured(data);
  return data;
}
