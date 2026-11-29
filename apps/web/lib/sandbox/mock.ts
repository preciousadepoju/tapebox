import type { Address, Hex } from 'viem';
import { FAUCET_DRIP } from '../faucet/config';
import { type Circuit, countOps, simulate } from '../netlist';
import type { Bits } from '../tnl';
import type { Activity, Chip, Sandbox } from './types';

const WEI = 10n ** 18n;
const FEE = 1_300_000_000_000_000n;

/** localStorage key for the mock sandbox state (per browser). Bump the suffix to invalidate. */
const STORE_KEY = 'tapebox.mock.v1';

type MockAccount = { okbWei: bigint; nand: number; latch: number };
type MockChip = Chip & { gates_: Circuit };

/** The in-memory state, serialized for localStorage (bigints -> strings, Maps -> arrays). */
interface PersistedMock {
  block: string;
  nextId: number;
  accounts: [string, { okbWei: string; nand: number; latch: number }][];
  chips: [string, Omit<MockChip, 'blockNumber'> & { blockNumber: string | null }][];
  log: (Omit<Activity, 'blockNumber'> & { blockNumber: string | null })[];
}

interface LoadedMock {
  block: bigint;
  nextId: number;
  accounts: Map<string, MockAccount>;
  chips: Map<string, MockChip>;
  log: Activity[];
}

/** Read persisted state. Returns null if absent, unavailable, or malformed. */
function loadPersisted(): LoadedMock | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as PersistedMock;
    return {
      block: BigInt(s.block),
      nextId: s.nextId,
      accounts: new Map(
        s.accounts.map(([k, v]) => [k, { okbWei: BigInt(v.okbWei), nand: v.nand, latch: v.latch }]),
      ),
      chips: new Map(
        s.chips.map(([k, c]) => [
          k,
          { ...c, blockNumber: c.blockNumber == null ? undefined : BigInt(c.blockNumber) },
        ]),
      ),
      log: s.log.map((e) => ({
        ...e,
        blockNumber: e.blockNumber == null ? null : BigInt(e.blockNumber),
      })),
    };
  } catch {
    return null;
  }
}

function rand(bytes: number): Hex {
  const b = new Uint8Array(bytes);
  globalThis.crypto.getRandomValues(b);
  return `0x${Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * In-browser stand-in used only when the server has no TAPEBOX_RPC. Same rules as the fork
 * (fee, NAND and LATCH burn, step semantics), nothing leaves the page. State is persisted to
 * localStorage so balances and chips survive a page refresh (the burner key persists the same way).
 */
export function createMockSandbox(latencyMs = 250): Sandbox {
  const init = loadPersisted();
  let block = init?.block ?? 77_014_830n;
  let nextId = init?.nextId ?? 1000;
  const accounts = init?.accounts ?? new Map<string, MockAccount>();
  const chips = init?.chips ?? new Map<string, MockChip>();
  const log: Activity[] = init?.log ?? [];

  const save = () => {
    try {
      if (typeof window === 'undefined') return;
      const data: PersistedMock = {
        block: block.toString(),
        nextId,
        accounts: [...accounts].map(([k, v]) => [
          k,
          { okbWei: v.okbWei.toString(), nand: v.nand, latch: v.latch },
        ]),
        chips: [...chips].map(([k, c]) => [
          k,
          { ...c, blockNumber: c.blockNumber == null ? null : c.blockNumber.toString() },
        ]),
        log: log.map((e) => ({
          ...e,
          blockNumber: e.blockNumber == null ? null : e.blockNumber.toString(),
        })),
      };
      window.localStorage.setItem(STORE_KEY, JSON.stringify(data));
    } catch {
      // storage unavailable (private mode, blocked) — the session still works in memory.
    }
  };

  const wait = () => new Promise((r) => setTimeout(r, latencyMs));
  const acct = (a: Address) => {
    const k = a.toLowerCase();
    let v = accounts.get(k);
    if (!v) {
      v = { okbWei: 0n, nand: 0, latch: 0 };
      accounts.set(k, v);
    }
    return v;
  };
  const record = (e: Omit<Activity, 'timestamp' | 'blockNumber'>) => {
    block += 1n;
    log.unshift({ ...e, blockNumber: block, timestamp: Date.now() });
    return block;
  };
  const bitsOf = (names: string[], v: Bits) => names.map((n) => Boolean(v[n]));
  const named = (names: string[], bits: boolean[]): Bits =>
    Object.fromEntries(names.map((n, i) => [n, Boolean(bits[i])]));

  const sandbox: Sandbox = {
    mode: 'mock',
    credit(address) {
      const a = acct(address);
      a.okbWei = BigInt(FAUCET_DRIP.okb) * WEI;
      a.nand += Number(FAUCET_DRIP.nand);
      a.latch += Number(FAUCET_DRIP.latch);
      record({
        txHash: rand(32),
        kind: 'faucet',
        from: address,
        summary: `${FAUCET_DRIP.okb} OKB, +${FAUCET_DRIP.nand} NAND, +${FAUCET_DRIP.latch} LATCH`,
      });
      save();
    },
    async balances(address) {
      const a = acct(address);
      const frac = ((a.okbWei % WEI) * 10000n) / WEI;
      return {
        okb: `${a.okbWei / WEI}.${frac.toString().padStart(4, '0')}`,
        okbWei: a.okbWei,
        nand: a.nand,
        latch: a.latch,
      };
    },
    async tapeOut({ compiled, account, name, source }) {
      await wait();
      const a = acct(account);
      const { nand, latch } = compiled.cost;
      if (a.nand < nand || a.latch < latch) {
        throw new Error(
          `not enough transistors: need ${nand} NAND + ${latch} LATCH, have ${a.nand} + ${a.latch}. Use the faucet.`,
        );
      }
      if (a.okbWei < FEE) throw new Error('not enough OKB for the 0.0013 OKB fee. Use the faucet.');
      a.nand -= nand;
      a.latch -= latch;
      a.okbWei -= FEE;
      const id = String(nextId++);
      const txHash = rand(32);
      const label = name?.trim() || `chip #${id}`;
      const blockNumber = record({
        txHash,
        kind: 'tapeOut',
        from: account,
        summary: `taped out ${label} (${nand} NAND, ${latch} LATCH)`,
      });
      chips.set(id, {
        circuitId: id,
        name: label,
        owner: account,
        createdAt: Date.now(),
        blockNumber,
        txHash,
        source,
        gates_: compiled.circuit,
      });
      save();
      return { circuitId: id, txHash };
    },
    async eval({ circuitId, compiled, inputs, state }) {
      await wait();
      const chip = chips.get(circuitId);
      if (!chip) throw new Error(`no circuit ${circuitId} on this sandbox`);
      const r = simulate(
        chip.gates_,
        bitsOf(compiled.inputs, inputs),
        bitsOf(compiled.latches, state ?? {}),
      );
      return named(compiled.outputs, r.outputs);
    },
    async step({ circuitId, compiled, inputs, state }) {
      await wait();
      const chip = chips.get(circuitId);
      if (!chip) throw new Error(`no circuit ${circuitId} on this sandbox`);
      const r = simulate(
        chip.gates_,
        bitsOf(compiled.inputs, inputs),
        bitsOf(compiled.latches, state),
      );
      return {
        outputs: named(compiled.outputs, r.outputs),
        state: named(compiled.latches, r.nextState),
      };
    },
    async chips(owner) {
      const list = [...chips.values()].map(({ gates_, ...c }) => ({
        ...c,
        inputs: gates_.inputs,
        outputs: gates_.outputs,
        latches: countOps(gates_.gates).latch,
        gates: gates_.gates.length,
      }));
      return (
        owner ? list.filter((c) => c.owner.toLowerCase() === owner.toLowerCase()) : list
      ).sort((a, b) => b.createdAt - a.createdAt);
    },
    async activity(limit = 50) {
      return log.slice(0, limit);
    },
    log(entry) {
      log.unshift({ ...entry, blockNumber: entry.blockNumber ?? block, timestamp: Date.now() });
      save();
    },
  };
  return sandbox;
}
