/**
 * In-memory sliding-window limiter. Good for one long-running server (or one serverless instance);
 * swap `store` for Redis/Upstash if the faucet ever runs on many instances at once.
 *
 * The limit and window can be re-applied at runtime with `configure()` so a changed env var (in dev,
 * or a redeploy that reuses a warm instance) is honored exactly instead of the value frozen at the
 * first request. Recorded hits are kept across a reconfigure.
 */
export class SlidingWindowLimiter {
  private readonly hits = new Map<string, number[]>();
  private limit: number;
  private windowMs: number;
  private readonly nowFn?: () => number;
  private readonly maxKeys: number;

  constructor(opts: { limit: number; windowMs: number; now?: () => number; maxKeys?: number }) {
    this.limit = opts.limit;
    this.windowMs = opts.windowMs;
    this.nowFn = opts.now;
    this.maxKeys = opts.maxKeys ?? 100_000;
  }

  /** Re-apply the limit/window in place, keeping recorded hits. Lets env changes take effect. */
  configure(opts: { limit: number; windowMs: number }) {
    this.limit = opts.limit;
    this.windowMs = opts.windowMs;
  }

  private now() {
    return this.nowFn ? this.nowFn() : Date.now();
  }

  private recent(key: string, t: number) {
    const list = (this.hits.get(key) ?? []).filter((at) => t - at < this.windowMs);
    if (list.length) this.hits.set(key, list);
    else this.hits.delete(key);
    return list;
  }

  /** Milliseconds until `key` may try again (0 when allowed now). */
  retryAfter(key: string): number {
    const t = this.now();
    const list = this.recent(key, t);
    if (list.length < this.limit) return 0;
    const oldest = list[list.length - this.limit] ?? t;
    return Math.max(1, this.windowMs - (t - oldest));
  }

  /** Record a hit. Returns a function that undoes it (used when funding fails). */
  hit(key: string): () => void {
    const t = this.now();
    const list = this.recent(key, t);
    list.push(t);
    this.hits.set(key, list);
    if (this.hits.size > this.maxKeys) this.prune(t);
    return () => {
      const cur = this.hits.get(key);
      if (!cur) return;
      const idx = cur.lastIndexOf(t);
      if (idx >= 0) cur.splice(idx, 1);
      if (!cur.length) this.hits.delete(key);
    };
  }

  private prune(t: number) {
    for (const key of [...this.hits.keys()]) this.recent(key, t);
  }

  reset() {
    this.hits.clear();
  }
}
