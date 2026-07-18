import { Router, Request, Response } from "express";
import { hybridSearch } from "../rag/hybridSearch";
import { rewriteQuery, rerankProducts } from "../rag/queryRewrite";
import { buildRAGPrompt } from "../rag/contextBuilder";
import { streamResponse } from "../rag/claude";
import { logEvent, saveConversation } from "../services/analytics";
import { scrapeForQuery, type ScrapeResult } from "../scrapers/orchestrator";
import type { ChatMessage, Product } from "../types";

const router = Router();

/** Keep chat TTFB low for Vercel/edge proxies (SSE/JSON timeouts). */
const SCRAPE_BUDGET_MS = 4500;

function mergeProducts(scraped: Product[], ranked: Product[]): Product[] {
  const seen = new Set<string>();
  const merged: Product[] = [];

  for (const p of [...scraped, ...ranked]) {
    if (!seen.has(p.id)) {
      seen.add(p.id);
      merged.push(p);
    }
  }

  return merged.slice(0, 8);
}

function emptyScrape(): ScrapeResult {
  return { products: [], marketplaces: [], scraped: 0, source: "fallback" };
}

async function scrapeWithBudget(
  message: string,
  rewrittenQuery: string,
  sessionId?: string
): Promise<ScrapeResult> {
  try {
    return await Promise.race([
      scrapeForQuery(message, rewrittenQuery, sessionId),
      new Promise<ScrapeResult>((resolve) =>
        setTimeout(() => resolve(emptyScrape()), SCRAPE_BUDGET_MS)
      ),
    ]);
  } catch {
    return emptyScrape();
  }
}

async function collectResponse(prompt: string): Promise<string> {
  let full = "";
  for await (const chunk of streamResponse(prompt)) {
    full += chunk;
  }
  return full;
}

router.post("/", async (req: Request, res: Response) => {
  try {
    const message: string = req.body.message?.trim();
    const history: ChatMessage[] = req.body.history ?? [];
    const stream: boolean = req.body.stream !== false;

    if (!message) {
      res.status(400).json({ error: "Message is required" });
      return;
    }

    const rewrittenQuery = await rewriteQuery(message, history);

    const [scrapeResult, searchResults] = await Promise.all([
      scrapeWithBudget(message, rewrittenQuery, req.sessionId),
      hybridSearch(rewrittenQuery, { topK: 10 }),
    ]);

    const ranked = await rerankProducts(
      rewrittenQuery,
      searchResults.map((r) => r.product),
      5
    );

    const products = mergeProducts(scrapeResult.products, ranked);
    const prompt = buildRAGPrompt(message, products, history, scrapeResult.marketplaces);

    await logEvent(
      {
        type: "query",
        message,
        rewrittenQuery,
        productCount: products.length,
        sessionId: req.sessionId,
        scraped: scrapeResult.scraped,
      },
      req.sessionId
    );

    if (scrapeResult.scraped > 0) {
      await logEvent(
        {
          type: "scrape",
          query: rewrittenQuery,
          productsFound: scrapeResult.scraped,
          marketplaces: scrapeResult.marketplaces,
        },
        req.sessionId
      );
    }

    const updatedHistory = [
      ...history,
      { role: "user" as const, content: message },
    ];

    const metadata = {
      type: "metadata" as const,
      products,
      rewrittenQuery,
      sessionId: req.sessionId,
      scrape: {
        count: scrapeResult.scraped,
        marketplaces: scrapeResult.marketplaces,
        source: scrapeResult.source,
      },
    };

    if (stream) {
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("Connection", "keep-alive");
      res.setHeader("X-Accel-Buffering", "no");
      res.setHeader("X-Session-Id", req.sessionId);

      res.write(`data: ${JSON.stringify(metadata)}\n\n`);
      if (typeof (res as Response & { flush?: () => void }).flush === "function") {
        (res as Response & { flush: () => void }).flush();
      }

      let fullResponse = "";
      try {
        for await (const chunk of streamResponse(prompt)) {
          fullResponse += chunk;
          res.write(`data: ${JSON.stringify({ type: "text", content: chunk })}\n\n`);
        }
        res.write("data: [DONE]\n\n");
      } catch (err) {
        res.write(
          `data: ${JSON.stringify({ type: "error", content: (err as Error).message })}\n\n`
        );
      }

      updatedHistory.push({ role: "assistant", content: fullResponse });
      await saveConversation(req.sessionId, updatedHistory);
      res.end();
      return;
    }

    const fullResponse = await collectResponse(prompt);

    updatedHistory.push({ role: "assistant", content: fullResponse });
    await saveConversation(req.sessionId, updatedHistory);

    res.json({
      response: fullResponse,
      products,
      rewrittenQuery,
      sessionId: req.sessionId,
      scrape: metadata.scrape,
    });
  } catch (err) {
    console.error("[chat] error:", (err as Error).message);
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
