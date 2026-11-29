import { faucetRetryAfterMs, recordFaucetHit } from '@/lib/faucet/client-limit';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

/**
 * Regression test for "faucet rate limit resets on refresh": in mock mode the limit is enforced in
 * the browser and persisted to localStorage, so refreshing (a fresh read) must still see prior drips.
 */
const ADDR = '0xabcabcabcabcabcabcabcabcabcabcabcabcabca' as const;

function installStorage() {
  const store = new Map<string, string>();
  (globalThis as unknown as { window?: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    },
  };
}

describe('faucet client-side rate limit', () => {
  beforeEach(installStorage);
  afterEach(() => {
    (globalThis as unknown as { window?: unknown }).window = undefined;
  });

  it('allows up to the limit, then blocks until the window passes', () => {
    const t0 = 1_000_000;
    const windowMs = 10 * 60_000; // 10 minutes
    const limit = 3;

    expect(faucetRetryAfterMs(ADDR, limit, windowMs, t0)).toBe(0);
    recordFaucetHit(ADDR, windowMs, t0);
    recordFaucetHit(ADDR, windowMs, t0 + 1_000);
    recordFaucetHit(ADDR, windowMs, t0 + 2_000);

    // 3 hits = at the limit -> blocked.
    expect(faucetRetryAfterMs(ADDR, limit, windowMs, t0 + 3_000)).toBeGreaterThan(0);
    // Once the oldest hit ages out of the window, a drip is allowed again.
    expect(faucetRetryAfterMs(ADDR, limit, windowMs, t0 + windowMs + 1)).toBe(0);
  });

  it('persists hits so a refresh (fresh read) still counts them', () => {
    const windowMs = 6 * 3600 * 1000;
    expect(faucetRetryAfterMs(ADDR, 1, windowMs, 5_000)).toBe(0);
    recordFaucetHit(ADDR, windowMs, 5_000);
    // A refresh is just another read of the same localStorage: the hit is still there.
    expect(faucetRetryAfterMs(ADDR, 1, windowMs, 6_000)).toBeGreaterThan(0);
  });

  it('is a no-op (never throws, always allows) when storage is unavailable', () => {
    (globalThis as unknown as { window?: unknown }).window = undefined;
    expect(() => recordFaucetHit(ADDR, 1000, 0)).not.toThrow();
    expect(faucetRetryAfterMs(ADDR, 1, 1000, 0)).toBe(0);
  });
});
