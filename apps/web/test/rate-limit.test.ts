import { describe, expect, it } from 'vitest';
import { clientIp } from '../lib/faucet/config';
import { SlidingWindowLimiter } from '../lib/faucet/rate-limit';

describe('SlidingWindowLimiter', () => {
  it('allows `limit` hits per window, then reports the wait', () => {
    let t = 0;
    const l = new SlidingWindowLimiter({ limit: 2, windowMs: 1000, now: () => t });
    l.hit('a');
    t = 100;
    l.hit('a');
    expect(l.retryAfter('a')).toBe(900);
    expect(l.retryAfter('b')).toBe(0);
    t = 1000;
    expect(l.retryAfter('a')).toBe(0);
  });
  it('undo removes a hit', () => {
    const l = new SlidingWindowLimiter({ limit: 1, windowMs: 1000 });
    const undo = l.hit('a');
    expect(l.retryAfter('a')).toBeGreaterThan(0);
    undo();
    expect(l.retryAfter('a')).toBe(0);
  });

  it('a limit of 3 allows exactly 3, then blocks the 4th (no off-by-one)', () => {
    let t = 0;
    const l = new SlidingWindowLimiter({ limit: 3, windowMs: 1000, now: () => t });
    for (let i = 0; i < 3; i++) {
      t = i; // distinct timestamps inside the window
      expect(l.retryAfter('a')).toBe(0); // allowed
      l.hit('a');
    }
    t = 3;
    expect(l.retryAfter('a')).toBeGreaterThan(0); // the 4th is blocked
  });

  it('configure() applies a new limit without dropping recorded hits', () => {
    let t = 0;
    const l = new SlidingWindowLimiter({ limit: 4, windowMs: 1000, now: () => t });
    // Three hits recorded under the old, looser limit of 4 — still allowed.
    for (let i = 0; i < 3; i++) {
      t = i;
      l.hit('a');
    }
    t = 3;
    expect(l.retryAfter('a')).toBe(0); // 3 < 4, still allowed
    // Tighten the limit to 3 (as a changed env var would): the 3 existing hits now hit the cap.
    l.configure({ limit: 3, windowMs: 1000 });
    expect(l.retryAfter('a')).toBeGreaterThan(0); // honored immediately, hits preserved
  });
});

describe('clientIp', () => {
  it('prefers x-real-ip, then the first x-forwarded-for entry', () => {
    expect(clientIp(new Headers({ 'x-real-ip': '1.1.1.1', 'x-forwarded-for': '2.2.2.2' }))).toBe(
      '1.1.1.1',
    );
    expect(clientIp(new Headers({ 'x-forwarded-for': '2.2.2.2, 10.0.0.1' }))).toBe('2.2.2.2');
    expect(clientIp(new Headers())).toBe('unknown');
  });
});
