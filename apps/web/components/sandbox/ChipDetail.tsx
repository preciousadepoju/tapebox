'use client';

import type { Chip } from '@/lib/sandbox/types';
import { type Bits, type Compiled, compile, parse } from '@/lib/tnl';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSandbox } from './Provider';
import { BitBox, Button, Tag, short } from './ui';

/** Recompile a chip's stored netlist so it can be evaluated. null if absent or no longer valid. */
function compiledFromSource(source?: string): Compiled | null {
  if (!source) return null;
  try {
    const p = parse(source);
    if (p.errors.length) return null;
    return compile(p);
  } catch {
    return null;
  }
}

/** A modal over an Explorer chip: its netlist, composition, and a live eval()/step() panel. */
export function ChipDetail({ chip, onClose }: { chip: Chip; onClose: () => void }) {
  const { sdk } = useSandbox();
  const compiled = useMemo(() => compiledFromSource(chip.source), [chip.source]);
  const [inputs, setInputs] = useState<Bits>({});
  const [stateBits, setStateBits] = useState<Bits>({});
  const [outputs, setOutputs] = useState<Bits | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const toggle = (n: string) => setInputs((v) => ({ ...v, [n]: !v[n] }));

  const run = useCallback(async (fn: () => Promise<void>) => {
    setBusy(true);
    setErr(null);
    try {
      await fn();
    } catch (e) {
      setErr(e instanceof Error ? e.message.split('\n')[0] : 'error');
    } finally {
      setBusy(false);
    }
  }, []);

  const doEval = () =>
    run(async () => {
      if (!compiled) return;
      setOutputs(await sdk.eval({ circuitId: chip.circuitId, compiled, inputs, state: stateBits }));
    });
  const doStep = () =>
    run(async () => {
      if (!compiled) return;
      const r = await sdk.step({ circuitId: chip.circuitId, compiled, inputs, state: stateBits });
      setOutputs(r.outputs);
      setStateBits(r.state);
    });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close"
        className="absolute inset-0 cursor-default bg-black/60"
        onClick={onClose}
      />
      <div className="relative max-h-[85vh] w-full max-w-lg overflow-auto rounded-lg border border-line bg-panel p-5 text-sm">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-semibold text-lg">{chip.name}</h2>
            <p className="font-mono text-muted text-xs">
              id {chip.circuitId} · by {short(chip.owner)}
            </p>
          </div>
          <Button variant="ghost" onClick={onClose}>
            close
          </Button>
        </div>

        <div className="mt-3 flex flex-wrap gap-2 font-mono text-xs">
          {chip.gates !== undefined && (
            <Tag>
              {chip.inputs}→{chip.outputs} · {chip.gates} gates
              {chip.latches ? ` · ${chip.latches} latch` : ''}
            </Tag>
          )}
          {chip.txHash && <Tag title={chip.txHash}>tx {short(chip.txHash, 8, 6)}</Tag>}
          {chip.blockNumber !== undefined && <Tag>block {String(chip.blockNumber)}</Tag>}
        </div>

        {chip.source ? (
          <>
            <pre className="mt-3 overflow-x-auto rounded border border-line bg-panel-2 p-3 font-mono text-xs">
              {chip.source.trim()}
            </pre>
            {compiled ? (
              <div className="mt-4 space-y-3">
                <div>
                  <div className="text-muted text-xs">inputs — click to toggle</div>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {compiled.inputs.length === 0 ? (
                      <span className="text-muted text-xs">none</span>
                    ) : (
                      compiled.inputs.map((n) => (
                        <button
                          type="button"
                          key={n}
                          onClick={() => toggle(n)}
                          className="inline-flex items-center gap-1 rounded border border-line px-2 py-1 font-mono text-xs hover:border-muted"
                        >
                          {n} <BitBox on={Boolean(inputs[n])} />
                        </button>
                      ))
                    )}
                  </div>
                </div>
                {compiled.latches.length > 0 && (
                  <div className="font-mono text-muted text-xs">
                    state {compiled.latches.map((l) => `${l}=${stateBits[l] ? 1 : 0}`).join(' ')}
                  </div>
                )}
                <div className="flex gap-2">
                  <Button variant="secondary" onClick={doEval} disabled={busy}>
                    eval()
                  </Button>
                  <Button variant="secondary" onClick={doStep} disabled={busy}>
                    step()
                  </Button>
                  {compiled.latches.length > 0 && (
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setStateBits({});
                        setOutputs(null);
                      }}
                      disabled={busy}
                    >
                      reset state
                    </Button>
                  )}
                </div>
                {outputs && (
                  <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
                    <span className="text-muted">outputs:</span>
                    {Object.entries(outputs).map(([k, v]) => (
                      <span key={k} className="inline-flex items-center gap-1">
                        {k} <BitBox on={v} />
                      </span>
                    ))}
                  </div>
                )}
                {err && <p className="text-danger text-xs">{err}</p>}
              </div>
            ) : (
              <p className="mt-3 text-muted text-xs">
                This chip's saved netlist can't be recompiled to run here.
              </p>
            )}
          </>
        ) : (
          <p className="mt-3 text-muted text-xs">
            Taped out on the fork — open it in the Playground to run eval/step.
          </p>
        )}
      </div>
    </div>
  );
}
