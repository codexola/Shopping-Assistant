import { Router, Request, Response, NextFunction } from "express";
import { config } from "../config";
import { seedProductsFromJson, getAllProducts } from "../services/products";
import { upsertProductVectors } from "../rag/pinecone";

const router = Router();

function requireAdminKey(req: Request, res: Response, next: NextFunction): void {
  if (!config.adminApiKey) {
    res.status(503).json({ error: "Admin API not configured. Set ADMIN_API_KEY on VPS." });
    return;
  }
  const key = req.headers["x-admin-key"] as string | undefined;
  if (key !== config.adminApiKey) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
}

router.post("/seed", requireAdminKey, async (_req: Request, res: Response) => {
  try {
    const count = await seedProductsFromJson();
    const products = await getAllProducts();
    const vectorCount = await upsertProductVectors(products);

    res.json({
      message: "Database seeded and Pinecone synced",
      productsSeeded: count,
      vectorsUpserted: vectorCount,
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
