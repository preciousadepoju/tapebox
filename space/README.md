---
title: Tapebox Sandbox RPC
emoji: 🔌
colorFrom: green
colorTo: gray
sdk: docker
app_port: 7860
pinned: false
---

# Tapebox on-chain sandbox (public RPC)

A free, always-on fork of **X Layer mainnet (chain 196)** running the real
[TapeOut](https://github.com/TapeOutProtocol/TAPs) contracts, served as a public
JSON-RPC endpoint for the [Tapebox playground](https://github.com/preciousadepoju/tapebox).

- anvil boots from a committed snapshot (offline, no upstream backfill), pinned to v1.5.1.
- A zero-dependency proxy sits in front and **blocks cheat methods** (`anvil_*`, `evm_*`,
  `eth_sendTransaction`, …) for the public; signed `eth_sendRawTransaction` and reads pass through.
- The faucet backend authenticates with a bearer token to call `anvil_*` for funding.

The RPC URL is this Space's direct URL, e.g. `https://<user>-tapebox-sandbox-rpc.hf.space`.

## One-time setup

1. **Create the Space:** huggingface.co → New → **Space** → SDK **Docker** (blank) → push these files
   (`Dockerfile`, `entrypoint.sh`, `proxy/`, `state/`, this `README.md`) to its git repo.
2. **Set the admin token:** Space → **Settings → Variables and secrets → New secret**
   - Name `ADMIN_TOKEN`, value = `openssl rand -hex 32` (keep it; the web app needs the same value).
3. The Space builds and starts. Check it:
   ```sh
   curl https://<your-space>.hf.space/health            # -> {"ok":true}
   curl -s -X POST https://<your-space>.hf.space \
     -H 'content-type: application/json' \
     --data '{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}'   # -> "0xc4"
   ```

## Point the web app at it (Vercel)

Set, then redeploy:

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_TAPEBOX_RPC` | `https://<your-space>.hf.space` |
| `TAPEBOX_RPC` | `https://<your-space>.hf.space` |
| `TAPEBOX_ADMIN_TOKEN` | the `ADMIN_TOKEN` secret |

Free Spaces sleep after ~48h idle and wake on the next request (a brief cold start), reloading the
clean snapshot. For a 24/7, drift-free backend, upgrade the Space hardware or use the VPS path in
the repo's `DEPLOY.md`.
