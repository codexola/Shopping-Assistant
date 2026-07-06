import { Router, Request, Response } from "express";
import { logEvent, getRecentEvents } from "../services/analytics";
import type { AnalyticsEvent } from "../types";

const router = Router();

router.post("/", async (req: Request, res: Response) => {
  try {
    const event = req.body as AnalyticsEvent;
    await logEvent(event, req.sessionId);
    res.json({ ok: true });
  } catch {
    res.status(400).json({ error: "Invalid event" });
  }
});

router.get("/", async (_req: Request, res: Response) => {
  try {
    const events = await getRecentEvents(100);
    res.json({ events });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
