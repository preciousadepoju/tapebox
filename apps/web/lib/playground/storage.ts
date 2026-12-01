/**
 * Per-browser persistence for the playground editor (netlist source + toggled inputs). The editor
 * state is otherwise plain component state, so a refresh or a navigation away and back would reset it
 * to the default preset and lose whatever was being written. Stored in localStorage, SSR-safe.
 */
import type { Bits } from '../tnl';

const KEY = 'tapebox.playground.v1';

export interface PlaygroundState {
  source: string;
  inputs: Bits;
}

/** Read persisted editor state. null if absent, unavailable, or malformed. */
export function loadPlayground(): PlaygroundState | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as { source?: unknown; inputs?: unknown };
    if (typeof s.source !== 'string') return null;
    const inputs = s.inputs && typeof s.inputs === 'object' ? (s.inputs as Bits) : {};
    return { source: s.source, inputs };
  } catch {
    return null;
  }
}

/** Persist editor state. No-op when storage is unavailable (private mode, blocked). */
export function savePlayground(state: PlaygroundState) {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // storage unavailable — the session still works in memory.
  }
}
