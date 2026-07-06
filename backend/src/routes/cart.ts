import { Router, Request, Response } from "express";
import {
  getCartItems,
  addToCart,
  removeFromCart,
  getCartTotal,
} from "../services/cart";
import { logEvent } from "../services/analytics";

const router = Router();

router.get("/", async (req: Request, res: Response) => {
  try {
    const items = await getCartItems(req.sessionId);
    const total = await getCartTotal(req.sessionId);
    res.json({ items, total, sessionId: req.sessionId });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.post("/", async (req: Request, res: Response) => {
  try {
    const { productId, quantity = 1, productName } = req.body;
    if (!productId) {
      res.status(400).json({ error: "productId is required" });
      return;
    }

    const items = await addToCart(req.sessionId, productId, quantity);
    const total = await getCartTotal(req.sessionId);

    await logEvent(
      {
        type: "add_to_cart",
        productId,
        productName: productName ?? productId,
        sessionId: req.sessionId,
      },
      req.sessionId
    );

    res.json({ items, total, sessionId: req.sessionId });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.delete("/:productId", async (req: Request, res: Response) => {
  try {
    const items = await removeFromCart(req.sessionId, String(req.params.productId));
    const total = await getCartTotal(req.sessionId);
    res.json({ items, total, sessionId: req.sessionId });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
