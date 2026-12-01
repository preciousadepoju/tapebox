import Link from 'next/link';
import type { ReactNode } from 'react';

export const metadata = { title: 'Docs · Tapebox sandbox' };

function Code({ children }: { children: string }) {
  return (
    <pre className="overflow-x-auto rounded-md border border-line bg-panel p-4 font-mono text-[13px] leading-relaxed">
      <code>{children.trim()}</code>
    </pre>
  );
}

const A = ({ href, children }: { href: string; children: ReactNode }) =>
  href.startsWith('/') ? (
    <Link className="text-accent hover:underline" href={href}>
      {children}
    </Link>
  ) : (
    <a className="text-accent hover:underline" href={href}>
      {children}
    </a>
  );

const M = ({ children }: { children: ReactNode }) => (
  <code className="rounded bg-panel-2 px-1 py-0.5 font-mono text-[0.85em]">{children}</code>
);

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 space-y-4">
      <h2 className="group flex items-center gap-2 border-line border-b pb-2 font-semibold text-2xl">
        <a href={`#${id}`} className="hover:underline">
          {title}
        </a>
        <span className="text-accent opacity-0 transition group-hover:opacity-100">#</span>
      </h2>
      <div className="space-y-3 text-[15px] text-ink/90 leading-relaxed">{children}</div>
    </section>
  );
}

function Note({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-md border border-line border-l-2 border-l-accent bg-panel/60 px-4 py-3 text-[14px] text-muted">
      {children}
    </div>
  );
}

const TOC = [
  ['overview', 'What is Tapebox'],
  ['pages', 'The sandbox, page by page'],
  ['concepts', 'Core concepts'],
  ['netlist', 'Writing circuits (TNL)'],
  ['walkthrough', 'Your first chip in 60 seconds'],
  ['faucet', 'Faucet & wallet'],
  ['explorer', 'Explorer'],
  ['reports', 'Reports'],
  ['cli', 'From your own code'],
  ['tips', 'Good to know'],
] as const;

const PAGES = [
  ['/app/playground', 'Playground', 'Write a netlist, see it drawn live, tape it out, and run it.'],
  ['/app/faucet', 'Faucet', 'One click for free NAND, LATCH and OKB on your burner wallet.'],
  [
    '/app/explorer',
    'Explorer',
    'Every tape-out and beat on the sandbox. Click a chip to reopen it.',
  ],
  [
    '/app/reports',
    'Reports',
    'Renders the JSON from tapebox test — truth tables and beats, pass/fail.',
  ],
  ['/app/docs', 'Docs', 'This page.'],
] as const;

export default function Page() {
  return (
    <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-4 py-12 lg:grid-cols-[200px_1fr]">
      {/* sticky table of contents */}
      <aside className="hidden lg:block">
        <nav className="sticky top-20 space-y-1 text-sm">
          <p className="mb-2 font-semibold text-muted text-xs uppercase tracking-wide">
            On this page
          </p>
          {TOC.map(([id, label]) => (
            <a
              key={id}
              href={`#${id}`}
              className="block rounded px-2 py-1 text-muted hover:bg-panel-2 hover:text-ink"
            >
              {label}
            </a>
          ))}
        </nav>
      </aside>

      <article className="min-w-0 space-y-12">
        <header className="space-y-3">
          <p className="text-accent text-sm">Documentation</p>
          <h1 className="font-semibold text-4xl">Tapebox docs</h1>
          <p className="text-[17px] text-muted leading-relaxed">
            Tapebox is a free fork of X Layer mainnet running the real TapeOut contracts. You build
            digital logic circuits out of NAND and LATCH transistors, &ldquo;tape them out&rdquo; on
            chain as NFTs, and run them &mdash; all with free tokens that never touch mainnet. This
            page is the tour: what each part does and how it fits together.
          </p>
        </header>

        <Section id="overview" title="What is Tapebox">
          <p>
            Making a real chip means <b>taping out</b>: sending a finished design to a fab. It is
            expensive and gated. Tapebox makes that same idea a cheap, permissionless primitive
            &mdash; a circuit you tape out here is a real on-chain transaction that mints an NFT,
            for a fraction of a cent.
          </p>
          <p>Two ways it runs, shown by the badge in the top-right of the header:</p>
          <ul className="list-disc space-y-1 pl-6">
            <li>
              <M>fork · 196</M> &mdash; a real fork of X Layer (chain 196). Tape-outs are genuine
              on-chain transactions against the TapeOut contracts. This is what a local{' '}
              <M>tapebox up</M> gives you.
            </li>
            <li>
              <M>mock</M> &mdash; the hosted demo with no fork configured. The same rules run in an
              in-browser sandbox, so everyone gets a private, zero-setup playground. Your state
              lives in your browser.
            </li>
          </ul>
          <Note>
            Either way, nothing here touches mainnet and sandbox tokens are worth nothing. Break
            things freely.
          </Note>
        </Section>

        <Section id="pages" title="The sandbox, page by page">
          <p>The header links across the top are the whole app. Here is what each one is for:</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {PAGES.map(([href, title, blurb]) => (
              <Link
                key={href}
                href={href}
                className="rounded-lg border border-line bg-panel p-4 transition hover:border-muted"
              >
                <div className="font-semibold">{title}</div>
                <div className="mt-1 text-muted text-sm leading-snug">{blurb}</div>
              </Link>
            ))}
          </div>
          <p className="text-muted text-sm">
            The header also shows your current balances (NAND · LATCH · OKB) and your wallet. On the
            hosted site that wallet is a <b>burner</b> generated in your browser, so you never need
            MetaMask &mdash; though you can connect OKX Wallet or MetaMask from the menu if you
            want.
          </p>
        </Section>

        <Section id="concepts" title="Core concepts">
          <p>Four ideas and you have the whole model:</p>
          <ul className="space-y-3">
            <li>
              <b>Transistors.</b> <M>NAND</M> and <M>LATCH</M> are the raw material &mdash; ERC-1155
              tokens you hold in your wallet. A circuit <i>spends</i> them, like real silicon: one
              NAND per gate, one LATCH per latch.
            </li>
            <li>
              <b>The tape-out.</b> Pressing <b>Tape out</b> sends one transaction that burns those
              transistors plus a <M>0.0013 OKB</M> fee and mints your circuit as an NFT with an
              on-chain id.
            </li>
            <li>
              <b>Running it.</b> <M>eval()</M> reads the outputs for a set of inputs. <M>step()</M>{' '}
              advances one clock beat (for circuits with latches). Both are free read calls &mdash;
              no tokens, no fee.
            </li>
            <li>
              <b>Everything is logged.</b> Faucet drips, tape-outs and beats all show up in the{' '}
              <A href="/app/explorer">Explorer</A>.
            </li>
          </ul>
        </Section>

        <Section id="netlist" title="Writing circuits (TNL)">
          <p>
            Circuits are written in a tiny text netlist language, one statement per line. There are
            only four keywords:
          </p>
          <Code>{`
input a b          # declare named inputs
nand y a b         # a NAND gate named y, from wires a and b
latch q d          # a latch: each beat, q takes the value of d
output y           # declare an output
`}</Code>
          <p>
            Everything is built from NAND, because NAND alone can make every logic gate. For
            example, XOR is four NANDs:
          </p>
          <Code>{`
input a b
nand n1 a b
nand n2 a n1
nand n3 b n1
nand y  n2 n3
output y
`}</Code>
          <p>
            The diagram redraws as you type. Click any input to flip it and watch the signal move
            through the gates; the <b>Truth table</b> tab shows every input combination at once.
          </p>
          <p>
            <b>Memory and clocks.</b> A plain <M>latch q d</M> copies <M>d</M> into <M>q</M> every
            beat. Add an enable &mdash; <M>latch q d en</M> &mdash; and <M>q</M> only updates when{' '}
            <M>en</M> is 1. Any feedback loop must pass through a latch (combinational loops are
            rejected). Use <b>step()</b> to clock these one beat at a time and watch the state
            evolve.
          </p>
          <Note>
            Pick a ready-made circuit from the dropdown at the top-right of the Netlist panel (half
            adder, XOR, a latch, and more) to see working examples.
          </Note>
        </Section>

        <Section id="walkthrough" title="Your first chip in 60 seconds">
          <ol className="list-decimal space-y-3 pl-6">
            <li>
              Open the <A href="/app/faucet">Faucet</A> and click <b>Get test transistors</b>. Your
              balances jump to 1000 NAND, 100 LATCH and 100 OKB.
            </li>
            <li>
              Go to the <A href="/app/playground">Playground</A> and type a netlist (or keep the
              preset). Watch the diagram and the <b>Cost</b> line.
            </li>
            <li>
              On the <b>Run on sandbox</b> tab, press <b>Tape out on the sandbox</b>. Your NAND and
              LATCH tick down and a transaction hash appears &mdash; your circuit is now an NFT.
            </li>
            <li>
              Toggle the inputs and press <b>eval()</b> to read the outputs on chain (it checks
              against the diagram), or <b>step()</b> to run a beat and fill the beat log.
            </li>
            <li>
              Open the <A href="/app/explorer">Explorer</A> to see your tape-out in the feed.
            </li>
          </ol>
        </Section>

        <Section id="faucet" title="Faucet & wallet">
          <p>
            The <A href="/app/faucet">Faucet</A> funds your current wallet with 1000 NAND, 100 LATCH
            and 100 OKB (OKB covers the tape-out fee). There is a per-address rate limit; when you
            hit it, the button shows a live countdown until your next drip is available.
          </p>
          <p>
            Your wallet is a <b>burner</b> stored only in this browser. Need a clean slate? Hit{' '}
            <b>New burner</b> on the faucet page for a fresh address with its own allowance. You can
            also connect a real injected wallet (OKX Wallet / MetaMask) from the header menu &mdash;
            on a fork, the app checks it is pointed at chain 196 before letting you send.
          </p>
        </Section>

        <Section id="explorer" title="Explorer">
          <p>
            The <A href="/app/explorer">Explorer</A> is the activity feed for the whole sandbox:
            every faucet drip, tape-out and beat. It is interactive:
          </p>
          <ul className="list-disc space-y-1 pl-6">
            <li>
              <b>Click a chip</b> to open its detail &mdash; its netlist and a live eval/step panel,
              so you can re-run any circuit without leaving the page.
            </li>
            <li>
              <b>Click a transaction hash</b> to copy it.
            </li>
          </ul>
        </Section>

        <Section id="reports" title="Reports">
          <p>
            <A href="/app/reports">Reports</A> renders the JSON that <M>tapebox test</M> produces
            &mdash; truth tables and beat sequences with pass/fail, the same output your CI posts.
            Drop in a report (there is a sample to try) to see how a passing or failing run looks.
          </p>
        </Section>

        <Section id="cli" title="From your own code">
          <p>
            Everything the site does is in the published CLI and library. Run your own fork with
            free tokens and point your project at it:
          </p>
          <Code>{`
npm i -g @zevbuilds/tapebox     # or: npx @zevbuilds/tapebox <cmd>
tapebox up                      # local fork on :8545, dev accounts funded
tapebox fund 0xYourAddress      # 100 OKB, +1000 NAND, +100 LATCH
`}</Code>
          <p>Tape out straight from code against the real Circuits contract:</p>
          <Code>{`
import { DEFAULT_CPU, circuitsAbi } from '@tapebox/shared';
// tapeout(netlist, inputs, outputs), paying the 0.0013 OKB fee
await wallet.writeContract({
  address: DEFAULT_CPU.circuits, abi: circuitsAbi, functionName: 'tapeout',
  args: ['0x00000002000003', 2, 1], value: 1_300_000_000_000_000n,
});
`}</Code>
          <p>
            Put truth tables and beat sequences in <M>tapebox.config.ts</M> and run{' '}
            <M>tapebox test</M>. The same command runs in CI on every pull request, and{' '}
            <A href="/app/reports">Reports</A> renders its output:
          </p>
          <Code>{`
# .github/workflows/chips.yml
- run: npx @zevbuilds/tapebox test --junit results.xml
`}</Code>
        </Section>

        <Section id="tips" title="Good to know">
          <ul className="list-disc space-y-2 pl-6">
            <li>
              <b>Your work is saved.</b> The playground keeps your netlist and toggled inputs in
              this browser, so a refresh &mdash; or leaving the page and coming back &mdash; picks
              up exactly where you left off.
            </li>
            <li>
              <b>eval() vs step().</b> Use eval() for combinational circuits; use step() when there
              are latches and you want to advance the clock one beat at a time.
            </li>
            <li>
              <b>Reading the on-chain format.</b> A netlist is a list of records: a NAND is 7 bytes
              (<M>00</M> then two 3-byte wire numbers), a latch is 4 bytes (<M>01</M> then its input
              wire). Wires 0 and 1 are constant 0 and 1, inputs start at wire 2, each record drives
              the next wire, and the outputs are the last wires. The playground lays this out for
              you.
            </li>
            <li>
              <b>Nothing is real money.</b> Sandbox tokens have no value and nothing touches
              mainnet.
            </li>
          </ul>
          <p className="border-line border-t pt-4 text-muted text-sm">
            Ready? Grab tokens from the <A href="/app/faucet">Faucet</A> and build something in the{' '}
            <A href="/app/playground">Playground</A>.
          </p>
        </Section>
      </article>
    </div>
  );
}
