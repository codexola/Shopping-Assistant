import { Request, Response, NextFunction } from "express";
import { getOrCreateSession } from "../services/cart";
import { memoryGetOrCreateSession } from "../services/memoryStore";

const SESSION_HEADER = "x-session-id";

export async function sessionMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const existingId = req.headers[SESSION_HEADER] as string | undefined;
    const sessionId = await getOrCreateSession(existingId);
    req.sessionId = sessionId;
    res.setHeader(SESSION_HEADER, sessionId);
    next();
  } catch (err) {
    console.error("[session] Fallback to memory session:", (err as Error).message);
    const existingId = req.headers[SESSION_HEADER] as string | undefined;
    const sessionId = memoryGetOrCreateSession(existingId);
    req.sessionId = sessionId;
    res.setHeader(SESSION_HEADER, sessionId);
    next();
  }
}

declare global {
  namespace Express {
    interface Request {
      sessionId: string;
    }
  }
}
