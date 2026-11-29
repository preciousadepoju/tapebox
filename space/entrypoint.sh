#!/bin/sh
# Boot anvil from the snapshot (offline), then the cheat-gating proxy on $PORT.
set -eu

if [ -z "${ADMIN_TOKEN:-}" ] || [ "${#ADMIN_TOKEN}" -lt 24 ]; then
  echo "ERROR: set ADMIN_TOKEN (24+ chars) as a Space secret." >&2
  echo "       Space -> Settings -> Variables and secrets -> New secret." >&2
  echo "       Generate one with: openssl rand -hex 32" >&2
  exit 1
fi

echo "starting anvil from snapshot (chain 196, offline)..."
anvil --load-state ./state/xlayer-fork.json --chain-id 196 \
  --host 127.0.0.1 --port 8545 --base-fee 0 --gas-price 0 --no-rate-limit &

# Wait for anvil before exposing the proxy.
i=0
while [ "$i" -lt 90 ]; do
  if cast chain-id --rpc-url http://127.0.0.1:8545 >/dev/null 2>&1; then
    echo "anvil ready (chain $(cast chain-id --rpc-url http://127.0.0.1:8545))"
    break
  fi
  i=$((i + 1))
  sleep 1
done

echo "starting proxy on :${PORT}"
exec node ./proxy/server.mjs
