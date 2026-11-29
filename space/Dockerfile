# Tapebox on-chain sandbox for Hugging Face Spaces (Docker SDK).
# Boots anvil from the committed snapshot (offline, no upstream RPC) behind the
# cheat-gating RPC proxy. The proxy is the only public surface (port 7860).
FROM node:20-slim

# anvil + cast, pinned to v1.5.1 so the snapshot's state-dump format loads.
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl ca-certificates \
    && curl -fsSL https://github.com/foundry-rs/foundry/releases/download/v1.5.1/foundry_v1.5.1_linux_amd64.tar.gz \
         -o /tmp/foundry.tgz \
    && tar -xzf /tmp/foundry.tgz -C /usr/local/bin anvil cast \
    && rm /tmp/foundry.tgz \
    && apt-get purge -y curl && apt-get autoremove -y \
    && rm -rf /var/lib/apt/lists/* \
    && anvil --version

# Hugging Face Spaces run the container as uid 1000.
RUN useradd -m -u 1000 user
USER user
WORKDIR /home/user/app

COPY --chown=user:user proxy ./proxy
COPY --chown=user:user state ./state
COPY --chown=user:user entrypoint.sh ./entrypoint.sh

# UPSTREAM/PORT are fixed; ADMIN_TOKEN comes from the Space secret at runtime.
ENV UPSTREAM=http://127.0.0.1:8545 \
    PORT=7860 \
    RATE_PER_MIN=600

EXPOSE 7860
CMD ["sh", "./entrypoint.sh"]
