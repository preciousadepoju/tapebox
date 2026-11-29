# Deploying Tapebox

Three pieces:

1. **Web app** (`apps/web`, Next.js) — the playground. Deploys to Vercel.
2. **Fork** (anvil) — the chain backend. Runs privately on a VPS.
3. **Proxy** (`infra/proxy`) — public RPC in front of anvil; blocks cheat methods and rate-limits. Caddy terminates TLS.

You can ship the **frontend alone in mock mode** (no backend) or the **full on-chain demo** (frontend + backend).

---

## Option A — Frontend only (mock mode)

Fastest path. The whole playground runs as in-browser simulation; tape-outs are simulated, not on real contracts, but the UX is identical.

1. Vercel → **Import** this repo.
2. **Root Directory = `apps/web`** (Vercel auto-detects Next.js + the pnpm workspace and installs from the repo root).
3. **Leave all `*_TAPEBOX_RPC` env vars unset** → the app runs in mock mode.
4. Deploy.

---

## Option B — Full on-chain demo (frontend + backend)

### 1. Backend (VPS)

On a small VPS (1–2 GB RAM is plenty; the fork is pinned) with Docker + Docker Compose:

```sh
git clone https://github.com/preciousadepoju/tapebox && cd tapebox/infra
cp .env.example .env
# edit .env:
#   ADMIN_TOKEN=$(openssl rand -hex 32)   # secret; never expose publicly
#   DOMAIN=rpc.yourdomain.com             # point its DNS A-record at the VPS IP
#   STATE_URL=                            # leave EMPTY — state/xlayer-fork.json is in the repo
docker compose up -d
```

This boots:
- **anvil** — loads `state/xlayer-fork.json` offline (no upstream backfill needed), not exposed publicly.
- **proxy** — public, forwards to anvil, **blocks `anvil_*`/cheat methods** except with the admin bearer token, rate-limited by `RATE_PER_MIN`.
- **caddy** — auto-TLS on `DOMAIN`.

Verify:
```sh
curl -s https://rpc.yourdomain.com \
  -H 'content-type: application/json' \
  --data '{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}'
# -> {"jsonrpc":"2.0","id":1,"result":"0xc4"}   (chain 196)
```

### 2. Frontend (Vercel)

Same import as Option A (Root Directory = `apps/web`), but set these env vars:

| Variable | Value | Scope |
| --- | --- | --- |
| `NEXT_PUBLIC_TAPEBOX_RPC` | `https://rpc.yourdomain.com` | browser reads + burner txs (public, cheat-blocked) |
| `TAPEBOX_RPC` | `https://rpc.yourdomain.com` | server-only; the faucet route |
| `TAPEBOX_ADMIN_TOKEN` | the `ADMIN_TOKEN` from the VPS | server-only; lets the faucet call `anvil_*` through the proxy to fund burners |
| `FAUCET_ADDRESS_LIMIT` / `FAUCET_IP_LIMIT` | e.g. `1` / `5` | faucet throttle (see caveat) |

`NEXT_PUBLIC_*` is baked at build time — **redeploy after changing it.** Keep `TAPEBOX_ADMIN_TOKEN` out of any `NEXT_PUBLIC_*` var; it must never reach the browser.

---

## Operating it

- **Reset drift** — the fork state changes as people tape out. `infra/reset.sh` reloads the snapshot; cron it nightly for a long-running demo.
- **Guard the admin token** — it lives only in the VPS `.env` and Vercel's server env. If it leaks, anyone can mint via the faucet route. Rotate with `openssl rand -hex 32` and update both places.
- **Faucet abuse (known limitation)** — the faucet route's rate limits are in-memory and per-instance, so on Vercel's serverless they reset per lambda and don't truly throttle a determined abuser. The proxy's `RATE_PER_MIN` + cheat-method blocking cover the worst case. For sustained public exposure, move the faucet limits to a shared KV store.
- **Snapshot/anvil version** — `state/xlayer-fork.json` was produced by anvil **v1.5.1**; the compose anvil image and CI are pinned to match. Regenerate with `pnpm spike` if you bump the fork block or anvil version.
