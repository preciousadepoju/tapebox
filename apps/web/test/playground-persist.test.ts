import { loadPlayground, savePlayground } from '@/lib/playground/storage';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

/**
 * Regression test for "the playground resets on refresh": the editor's netlist and toggled inputs
 * are persisted to localStorage so a refresh — or navigating away and back — keeps the work.
 */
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

describe('playground persistence (survives a refresh / navigation)', () => {
  let store: Map<string, string>;
  beforeEach(() => {
    store = installStorage();
  });
  afterEach(() => {
    (globalThis as unknown as { window?: unknown }).window = undefined;
  });

  it('round-trips the netlist source and toggled inputs', () => {
    const state = { source: 'input a b\nnand y a b\noutput y', inputs: { a: true, b: false } };
    savePlayground(state);
    expect(loadPlayground()).toEqual(state);
  });

  it('returns null when nothing is stored', () => {
    expect(loadPlayground()).toBeNull();
  });

  it('ignores malformed stored state instead of throwing', () => {
    store.set('tapebox.playground.v1', '{ not valid json');
    expect(loadPlayground()).toBeNull();
  });

  it('ignores stored state with no source string', () => {
    store.set('tapebox.playground.v1', JSON.stringify({ inputs: { a: true } }));
    expect(loadPlayground()).toBeNull();
  });

  it('defaults inputs to an empty object when absent', () => {
    store.set('tapebox.playground.v1', JSON.stringify({ source: 'output z' }));
    expect(loadPlayground()).toEqual({ source: 'output z', inputs: {} });
  });

  it('never throws when storage is unavailable', () => {
    (globalThis as unknown as { window?: unknown }).window = undefined;
    expect(() => savePlayground({ source: 'x', inputs: {} })).not.toThrow();
    expect(loadPlayground()).toBeNull();
  });
});
