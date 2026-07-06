import { Pinecone } from "@pinecone-database/pinecone";
import { config } from "../config";
import type { Product } from "../types";
import { buildEmbeddingText } from "../services/products";
import { embedText } from "./embeddings";

let pineconeClient: Pinecone | null = null;

function getClient(): Pinecone | null {
  if (!config.pineconeApiKey) return null;
  if (!pineconeClient) {
    pineconeClient = new Pinecone({ apiKey: config.pineconeApiKey });
  }
  return pineconeClient;
}

export function isPineconeEnabled(): boolean {
  return Boolean(config.pineconeApiKey);
}

export async function ensureIndex(): Promise<void> {
  const client = getClient();
  if (!client) return;

  const indexes = await client.listIndexes();
  const exists = indexes.indexes?.some((i) => i.name === config.pineconeIndex);

  if (!exists) {
    const dimension = config.openaiApiKey ? 1536 : 512;
    await client.createIndex({
      name: config.pineconeIndex,
      dimension,
      metric: "cosine",
      spec: { serverless: { cloud: "aws", region: "us-east-1" } },
    });
    console.log(`Created Pinecone index: ${config.pineconeIndex} (dim=${dimension})`);
    await new Promise((r) => setTimeout(r, 10000));
  }
}

export async function upsertProductVectors(products: Product[]): Promise<number> {
  const client = getClient();
  if (!client) {
    console.warn("Pinecone not configured — skipping vector upsert");
    return 0;
  }

  await ensureIndex();
  const index = client.index(config.pineconeIndex);
  const namespace = index.namespace(config.pineconeNamespace);

  const vectors = [];
  for (const product of products) {
    const text = buildEmbeddingText(product);
    const values = await embedText(text);
    vectors.push({
      id: product.id,
      values,
      metadata: {
        name: product.name,
        price: product.price,
        category: product.category,
        tags: product.tags.join(", "),
        text: text.slice(0, 1000),
      },
    });
  }

  const batchSize = 100;
  for (let i = 0; i < vectors.length; i += batchSize) {
    await namespace.upsert(vectors.slice(i, i + batchSize));
  }

  return vectors.length;
}

export async function queryVectors(
  queryVector: number[],
  topK: number,
  filter?: Record<string, unknown>
): Promise<{ id: string; score: number }[]> {
  const client = getClient();
  if (!client) return [];

  const index = client.index(config.pineconeIndex);
  const namespace = index.namespace(config.pineconeNamespace);

  const result = await namespace.query({
    vector: queryVector,
    topK,
    includeMetadata: true,
    filter,
  });

  return (result.matches ?? []).map((m) => ({
    id: m.id,
    score: m.score ?? 0,
  }));
}
