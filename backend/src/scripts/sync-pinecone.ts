import { getAllProducts } from "../services/products";
import { upsertProductVectors } from "../rag/pinecone";
import { pool } from "../db/pool";

async function sync() {
  const products = await getAllProducts();
  if (products.length === 0) {
    console.error("No products in database. Run npm run db:seed first.");
    process.exit(1);
  }

  const count = await upsertProductVectors(products);
  console.log(`Synced ${count} product vectors to Pinecone.`);
  await pool.end();
}

sync().catch((err) => {
  console.error("Pinecone sync failed:", err);
  process.exit(1);
});
