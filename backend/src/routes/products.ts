import { Router, Request, Response } from "express";
import { getAllProducts, getProductById } from "../services/products";

const router = Router();

router.get("/", async (_req: Request, res: Response) => {
  try {
    const products = await getAllProducts();
    res.json({ products });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/:id", async (req: Request, res: Response) => {
  try {
    const product = await getProductById(String(req.params.id));
    if (!product) {
      res.status(404).json({ error: "Product not found" });
      return;
    }
    res.json({ product });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
