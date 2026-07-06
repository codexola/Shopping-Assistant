import { writeFileSync } from "fs";
import { join } from "path";
import products from "../data/products.json";

const VOCAB_SIZE = 512;

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1);
}

function hashToken(token: string): number {
  let hash = 0;
  for (let i = 0; i < token.length; i++) {
    hash = (hash * 31 + token.charCodeAt(i)) >>> 0;
  }
  return hash % VOCAB_SIZE;
}

function computeLocalEmbedding(text: string): number[] {
  const vector = new Array(VOCAB_SIZE).fill(0);
  for (const token of tokenize(text)) {
    vector[hashToken(token)] += 1;
  }
  const magnitude = Math.sqrt(vector.reduce((sum, v) => sum + v * v, 0)) || 1;
  return vector.map((v) => v / magnitude);
}

function buildEmbeddingText(product: (typeof products)[0]): string {
  return [
    product.name,
    `Category: ${product.category}`,
    `Tags: ${product.tags.join(", ")}`,
    `Description: ${product.description}`,
  ].join("\n");
}

const embeddings = products.map((product) => {
  const text = buildEmbeddingText(product);
  return { id: product.id, text, vector: computeLocalEmbedding(text) };
});

const outPath = join(__dirname, "../data/embeddings.json");
writeFileSync(outPath, JSON.stringify(embeddings, null, 2));
console.log(`Generated ${embeddings.length} embeddings → ${outPath}`);
