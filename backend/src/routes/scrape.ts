import { Router, Request, Response } from "express";
import { scrapeForQuery } from "../scrapers/orchestrator";
import { MARKETPLACES } from "../scrapers/marketplaces";

const router = Router();

router.get("/marketplaces", (_req: Request, res: Response) => {
  res.json({
    marketplaces: MARKETPLACES.map((m) => ({
      id: m.id,
      name: m.name,
      country: m.country,
      flag: m.flag,
      categoryUrl: m.categoryUrl,
      categories: m.categories,
      currency: m.currency,
    })),
  });
});

router.post("/", async (req: Request, res: Response) => {
  try {
    const query: string = req.body.query?.trim();
    if (!query) {
      res.status(400).json({ error: "query is required" });
      return;
    }

    const result = await scrapeForQuery(query, query, req.sessionId);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
