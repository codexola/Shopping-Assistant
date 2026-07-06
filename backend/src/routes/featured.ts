import { Router, Request, Response } from "express";
import { getFeaturedProducts } from "../services/featured";
import { runTrendingScrape, getLastTrendingRun } from "../scrapers/trendingScraper";

const router = Router();

router.get("/", async (_req: Request, res: Response) => {
  try {
    const data = await getFeaturedProducts();
    res.json({
      ...data,
      lastScheduledRun: getLastTrendingRun()?.toISOString() ?? null,
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.post("/refresh", async (_req: Request, res: Response) => {
  try {
    const count = await runTrendingScrape();
    const data = await getFeaturedProducts();
    res.json({ message: "Scrape completed", productsScraped: count, ...data });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
