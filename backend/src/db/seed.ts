import { seedProductsFromJson, getAllProducts } from "../services/products";
import { upsertProductVectors } from "../rag/pinecone";
import { pool } from "../db/pool";

async function seed() {
  console.log("Seeding PostgreSQL products...");
  const count = await seedProductsFromJson();
  console.log(`Seeded ${count} products.`);

  console.log("Syncing Pinecone vectors...");
  const products = await getAllProducts();
  const vectorCount = await upsertProductVectors(products);
  console.log(`Upserted ${vectorCount} vectors to Pinecone.`);

  await pool.end();
  console.log("Seed complete.");
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
