import { pool } from "../db/pool";
import { isDbError } from "../db/errors";
import type { AnalyticsEvent } from "../types";

export async function logEvent(
  event: AnalyticsEvent,
  sessionId?: string
): Promise<void> {
  try {
    await pool.query(
      "INSERT INTO analytics_events (session_id, event_type, payload) VALUES ($1, $2, $3)",
      [sessionId ?? null, event.type, JSON.stringify(event)]
    );
  } catch (err) {
    if (!isDbError(err)) throw err;
    // non-fatal when PostgreSQL is unavailable
  }
}

export async function getRecentEvents(limit = 100) {
  const result = await pool.query(
    `SELECT id, session_id, event_type, payload, created_at
     FROM analytics_events
     ORDER BY created_at DESC
     LIMIT $1`,
    [limit]
  );
  return result.rows;
}

export async function saveConversation(
  sessionId: string,
  messages: { role: string; content: string }[]
): Promise<void> {
  try {
    const existing = await pool.query(
      "SELECT id FROM conversations WHERE session_id = $1",
      [sessionId]
    );

    if (existing.rows[0]) {
      await pool.query(
        "UPDATE conversations SET messages = $1, updated_at = NOW() WHERE session_id = $2",
        [JSON.stringify(messages), sessionId]
      );
    } else {
      await pool.query(
        "INSERT INTO conversations (session_id, messages) VALUES ($1, $2)",
        [sessionId, JSON.stringify(messages)]
      );
    }
  } catch (err) {
    if (!isDbError(err)) throw err;
    // non-fatal when PostgreSQL is unavailable
  }
}

export async function getConversation(
  sessionId: string
): Promise<{ role: string; content: string }[]> {
  const result = await pool.query<{ messages: { role: string; content: string }[] }>(
    "SELECT messages FROM conversations WHERE session_id = $1",
    [sessionId]
  );
  return result.rows[0]?.messages ?? [];
}
