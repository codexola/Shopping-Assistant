import type { Product, SearchResult } from "../types";
import { getAllProducts, getProductById } from "../services/products";
import { embedText, cosineSimilarity, computeLocalEmbedding } from "./embeddings";
import { queryVectors, isPineconeEnabled } from "./pinecone";
import { buildEmbeddingText } from "../services/products";

interface HybridSearchOptions {
  topK?: number;
  maxPrice?: number;
  minPrice?: number;
  category?: string;
}

function extractPriceFilter(query: string): { maxPrice?: number; minPrice?: number } {
  const underMatch = query.match(/under\s*\$?(\d+)/i);
  const belowMatch = query.match(/below\s*\$?(\d+)/i);
  const lessThanMatch = query.match(/less\s+than\s*\$?(\d+)/i);
  const overMatch = query.match(/over\s*\$?(\d+)/i);
  const aboveMatch = query.match(/above\s*\$?(\d+)/i);

  const result: { maxPrice?: number; minPrice?: number } = {};
  const maxVal = underMatch?.[1] ?? belowMatch?.[1] ?? lessThanMatch?.[1];
  if (maxVal) result.maxPrice = parseInt(maxVal, 10);
  const minVal = overMatch?.[1] ?? aboveMatch?.[1];
  if (minVal) result.minPrice = parseInt(minVal, 10);
  return result;
}

function extractCategoryFilter(query: string): string | undefined {
  const categories = [
    "running shoes",
    "training shoes",
    "casual shoes",
    "apparel",
    "accessories",
  ];
  return categories.find((c) => query.toLowerCase().includes(c));
}

function keywordScore(product: Product, query: string): number {
  const terms = query.toLowerCase().split(/\s+/).filter((t) => t.length > 2);
  const haystack = [product.name, product.description, product.category, ...product.tags]
    .join(" ")
    .toLowerCase();
  let matches = 0;
  for (const term of terms) {
    if (haystack.includes(term)) matches++;
  }
  return matches / Math.max(terms.length, 1);
}

function passesFilters(product: Product, opts: HybridSearchOptions): boolean {
  if (opts.maxPrice !== undefined && product.price > opts.maxPrice) return false;
  if (opts.minPrice !== undefined && product.price < opts.minPrice) return false;
  if (opts.category && product.category !== opts.category) return false;
  return true;
}

async function localVectorSearch(
  queryVector: number[],
  topK: number
): Promise<{ id: string; score: number }[]> {
  const products = await getAllProducts();
  const scored = products.map((p) => {
    const text = buildEmbeddingText(p);
    const vec = computeLocalEmbedding(text);
    return { id: p.id, score: cosineSimilarity(queryVector, vec) };
  });
  return scored.sort((a, b) => b.score - a.score).slice(0, topK);
}

export async function hybridSearch(
  query: string,
  options: HybridSearchOptions = {}
): Promise<SearchResult[]> {
  const topK = options.topK ?? 10;
  const priceFilter = extractPriceFilter(query);
  const categoryFilter = extractCategoryFilter(query) ?? options.category;

  const filters: HybridSearchOptions = {
    maxPrice: options.maxPrice ?? priceFilter.maxPrice,
    minPrice: options.minPrice ?? priceFilter.minPrice,
    category: categoryFilter,
  };

  const queryVector = await embedText(query);

  let vectorResults: { id: string; score: number }[];

  if (isPineconeEnabled()) {
    const pineconeFilter: Record<string, unknown> = {};
    if (filters.maxPrice !== undefined) {
      pineconeFilter.price = { $lte: filters.maxPrice };
    }
    if (filters.minPrice !== undefined) {
      pineconeFilter.price = {
        ...(pineconeFilter.price as object),
        $gte: filters.minPrice,
      };
    }
    if (filters.category) {
      pineconeFilter.category = { $eq: filters.category };
    }

    vectorResults = await queryVectors(
      queryVector,
      topK * 2,
      Object.keys(pineconeFilter).length > 0 ? pineconeFilter : undefined
    );
  } else {
    vectorResults = await localVectorSearch(queryVector, topK * 2);
  }

  const scored: SearchResult[] = [];

  for (const { id, score: vectorScore } of vectorResults) {
    const product = await getProductById(id);
    if (!product || !passesFilters(product, filters)) continue;
    const kwScore = keywordScore(product, query);
    scored.push({ product, score: vectorScore * 0.7 + kwScore * 0.3 });
  }

  if (scored.length === 0) {
    const all = (await getAllProducts()).filter((p) => passesFilters(p, filters));
    for (const product of all) {
      scored.push({ product, score: keywordScore(product, query) });
    }
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, topK);
}
