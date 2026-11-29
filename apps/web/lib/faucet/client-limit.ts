/**
 * Per-browser faucet rate limit for mock mode. In mock mode the sandbox state lives in the browser,
 * so the limit has to live there too — the server's in-memory limiter is per-instance and resets on
 * serverless, which let anyone get unlimited drips by refreshing. Timestamps are kept in localStorage
 * keyed by address, so the limit survives a page refresh.
 */
const KEY = 'tapebox.faucet.v1';

type Hits = Record<string, number[]>;

function read(): Hits {
  try {
    if (typeof window === 'undefined') return {};
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : null;
    return parsed && typeof parsed === 'object' ? (parsed as Hits) : {};
  } catch {
    return {};
  }
}

function write(hits: Hits) {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(KEY, JSON.stringify(hits));
  } catch {
    // storage unavailable — fall back to no persistence.
  }
}

/** Timestamps for this address within the window, oldest first. */
function recent(address: string, windowMs: number, now: number): number[] {
  const k = address.toLowerCase();
  return (read()[k] ?? []).filter((t) => now - t < windowMs).sort((a, b) => a - b);
}

/** Milliseconds to wait before another drip is allowed, or 0 if one is allowed now. */
export function faucetRetryAfterMs(
  address: string,
  limit: number,
  windowMs: number,
  now: number = Date.now(),
): number {
  const hits = recent(address, windowMs, now);
  if (hits.length < limit) return 0;
  // The oldest hit in the window frees a slot when it ages out.
  return Math.max(0, hits[hits.length - limit] + windowMs - now);
}

/** Record a successful drip for this address. */
export function recordFaucetHit(address: string, windowMs: number, now: number = Date.now()) {
  const hits = read();
  const k = address.toLowerCase();
  // Keep only in-window timestamps plus the new one, so the store doesn't grow forever.
  hits[k] = [...(hits[k] ?? []).filter((t) => now - t < windowMs), now];
  write(hits);
}

/** Human-friendly wait, e.g. "45s", "6 min", "2 h". */
export function formatWait(ms: number): string {
  const s = Math.ceil(ms / 1000);
  if (s < 90) return `${s}s`;
  const m = Math.ceil(s / 60);
  if (m < 90) return `${m} min`;
  return `${Math.ceil(m / 60)} h`;
}
