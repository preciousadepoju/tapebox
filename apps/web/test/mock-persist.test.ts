import { createMockSandbox } from '@/lib/sandbox/mock';
import { compile, parse } from '@/lib/tnl';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

/**
 * Regression test for "mock faucet balances reset to 0 on refresh": the mock sandbox keeps state in
 * memory, so without persistence a fresh instance (what a page refresh builds) starts empty while the
 * burner address — stored separately — survives. The sandbox now mirrors its state to localStorage.
 *
 * The web test environment is `node`, so we stand up a tiny in-memory localStorage on window.
 */
const ADDR = '0x1111111111111111111111111111111111111111' as const;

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
  return store;
}

describe('mock sandbox persistence (survives a refresh)', () => {
  let store: Map<string, string>;
  beforeEach(() => {
    store = installStorage();
  });
  afterEach(() => {
    (globalThis as unknown as { window?: unknown }).window = undefined;
  });

  it('keeps faucet balances across a fresh sandbox instance', async () => {
    const first = createMockSandbox(0);
    first.credit?.(ADDR);
    const before = await first.balances(ADDR);
    expect(before.nand).toBeGreaterThan(0);
    expect(before.okbWei).toBeGreaterThan(0n);

    // A page refresh builds a brand-new sandbox; it must read the persisted balances.
    const afterRefresh = createMockSandbox(0);
    const after = await afterRefresh.balances(ADDR);
    expect(after).toEqual(before);
  });

  it('keeps the activity log across a fresh sandbox instance', async () => {
    const first = createMockSandbox(0);
    first.credit?.(ADDR);
    expect((await first.activity()).some((e) => e.kind === 'faucet')).toBe(true);

    const afterRefresh = createMockSandbox(0);
    expect((await afterRefresh.activity()).some((e) => e.kind === 'faucet')).toBe(true);
  });

  it('a brand-new sandbox with no stored state starts at zero', async () => {
    const fresh = createMockSandbox(0);
    const b = await fresh.balances(ADDR);
    expect(b.nand).toBe(0);
    expect(b.latch).toBe(0);
    expect(b.okbWei).toBe(0n);
  });

  it('ignores malformed stored state instead of throwing', async () => {
    store.set('tapebox.mock.v1', '{ not valid json');
    const fresh = createMockSandbox(0);
    const b = await fresh.balances(ADDR);
    expect(b.nand).toBe(0);
  });

  it('stores the netlist source on taped-out chips so they can be reopened', async () => {
    const src = 'input a b\nnand y a b\noutput y';
    const compiled = compile(parse(src));
    const s = createMockSandbox(0);
    s.credit?.(ADDR);
    await s.tapeOut({ compiled, account: ADDR, wallet: null, name: 'nand', source: src });
    expect((await s.chips(ADDR))[0]?.source).toBe(src);
    // The source survives a refresh too, so the Explorer can reopen and run it.
    expect((await createMockSandbox(0).chips(ADDR))[0]?.source).toBe(src);
  });
});
