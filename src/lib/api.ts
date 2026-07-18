const SESSION_KEY = "fitfind_session_id";

const DEFAULT_BACKEND =
  process.env.NODE_ENV === "production"
    ? "http://103.179.45.111:4001"
    : "http://localhost:4010";

/**
 * Browser: same-origin paths → Vercel/Next rewrites → VPS :4001
 * SSR: direct BACKEND_URL (local dev only; production pages are client-side)
 */
function resolveApiUrl(): string {
  if (typeof window !== "undefined") {
    return "";
  }
  return (process.env.BACKEND_URL ?? DEFAULT_BACKEND).replace(/\/$/, "");
}

export function getApiUrl(): string {
  return resolveApiUrl();
}

export function getSessionId(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(SESSION_KEY);
}

export function setSessionId(id: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(SESSION_KEY, id);
}

function getHeaders(): HeadersInit {
  const headers: HeadersInit = { "Content-Type": "application/json" };
  const sessionId = getSessionId();
  if (sessionId) headers["X-Session-Id"] = sessionId;
  return headers;
}

function handleSessionHeader(res: Response): void {
  const sessionId = res.headers.get("X-Session-Id");
  if (sessionId) setSessionId(sessionId);
}

function buildUrl(path: string): string {
  const base = getApiUrl();
  return base ? `${base}${path}` : path;
}

export async function checkApiHealth(): Promise<boolean> {
  try {
    const res = await fetch(buildUrl("/health"), {
      method: "GET",
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { status?: string; name?: string };
    return data.status === "ok" || data.name === "FitFind API";
  } catch {
    return false;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(buildUrl(path), {
    ...options,
    headers: { ...getHeaders(), ...options.headers },
    signal: options.signal ?? AbortSignal.timeout(45000),
  });

  handleSessionHeader(res);

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error ?? `API error ${res.status}`);
  }

  return res.json() as Promise<T>;
}

export async function apiStream(
  path: string,
  body: unknown,
  onEvent: (data: Record<string, unknown>) => void
): Promise<void> {
  const res = await fetch(buildUrl(path), {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(60000),
  });

  handleSessionHeader(res);

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error ?? `Stream error ${res.status}`);
  }

  const reader = res.body?.getReader();
  const decoder = new TextDecoder();
  if (!reader) throw new Error("No response body");

  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      const data = line.slice(6).trim();
      if (data === "[DONE]") return;
      try {
        onEvent(JSON.parse(data));
      } catch {
        // skip malformed
      }
    }
  }
}
