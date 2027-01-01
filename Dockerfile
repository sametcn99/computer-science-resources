FROM oven/bun:1.5.0 AS dependencies
WORKDIR /app
ARG TARGETARCH
COPY package.json bun.lock ./
RUN --mount=type=cache,id=csbuddy-bun-${TARGETARCH},target=/root/.bun/install/cache,sharing=locked \
    bun install --frozen-lockfile

FROM dependencies AS catalog-inputs
COPY data ./data
COPY shared ./shared

FROM catalog-inputs AS worker-build
COPY worker ./worker
RUN bun worker/catalog.ts --legacy-dates && \
    bun build worker/main.ts --target=bun --external sharp --outfile=worker.js --minify && \
    bun build worker/rss/remove.ts --target=bun --outfile=rss-remove.js --minify

FROM oven/bun:1.5.0-slim AS worker
WORKDIR /app
COPY --from=worker-build /app/data/rss ./data/rss
COPY --from=worker-build /app/sites.input /app/revisions.input /app/ranking.input /app/worker.js /app/rss-remove.js ./
COPY --from=worker-build /app/node_modules/sharp ./node_modules/sharp
COPY --from=worker-build /app/node_modules/@img ./node_modules/@img
COPY --from=worker-build /app/node_modules/detect-libc ./node_modules/detect-libc
COPY --from=worker-build /app/node_modules/semver ./node_modules/semver
RUN mkdir /storage /bot-keys && chown bun:bun /storage /bot-keys && chmod 700 /bot-keys
ENV CSBUDDY_STORAGE=/storage WORKER_CATALOG=/app/sites.input WORKER_RANK_CATALOG=/app/ranking.input WORKER_REVISIONS=/app/revisions.input
USER bun
CMD ["bun", "worker.js", "--watch"]

FROM catalog-inputs AS discord-build
COPY discord ./discord
RUN bun discord/inventory.ts && bun build discord/main.ts discord/check.ts --target=bun --outdir=dist --minify

FROM oven/bun:1.5.0-slim AS discord
WORKDIR /app
COPY --from=discord-build /app/dist ./dist
COPY discord/emojis ./discord/emojis
RUN mkdir /data && chown bun:bun /data
ENV CSBUDDY_STORAGE=/storage CSBUDDY_OUTBOUND_DB=/outbound/outbound.sqlite DISCORD_STORAGE=/data DISCORD_CATALOG=/app/dist/discord-catalog.json
USER bun
CMD ["bun", "dist/main.js", "--container"]

FROM catalog-inputs AS telegram-build
COPY telegram ./telegram
RUN bun telegram/inventory.ts && bun build telegram/main.ts telegram/check.ts --target=bun --outdir=dist --minify

FROM oven/bun:1.5.0-slim AS telegram
WORKDIR /app
COPY --from=telegram-build /app/dist ./dist
RUN mkdir /data && chown bun:bun /data
ENV CSBUDDY_STORAGE=/storage TELEGRAM_STORAGE=/data TELEGRAM_INVENTORY=/app/dist/directory.json
USER bun
CMD ["bun", "dist/main.js", "--container"]

FROM catalog-inputs AS webhooks-build
COPY security ./security
COPY webhooks ./webhooks
COPY vault-sync ./vault-sync
RUN bun build webhooks/main.ts webhooks/delivery.ts webhooks/auth.ts security/bootstrap.ts security/rewrap.ts vault-sync/server.ts --target=bun --outdir=dist --minify

FROM oven/bun:1.5.0-slim AS webhooks
WORKDIR /app
COPY --from=webhooks-build /app/dist ./dist
RUN mkdir -p /connections /keys /credentials /auth /vaults /srv/config /srv/auth /srv/credentials /srv/keys-engine /srv/keys-delivery /srv/keys-auth /srv/keys-rollback /srv/legacy && chown -R bun:bun /srv /connections /keys /credentials /auth /vaults
ENV CSBUDDY_STORAGE=/storage WEBHOOK_STORAGE=/connections WEBHOOK_BIND=0.0.0.0
USER bun
CMD ["bun", "dist/webhooks/main.js"]

FROM catalog-inputs AS compiled-catalog
COPY web/scripts/build-catalog.ts ./web/scripts/
COPY web/app/shared.ts ./web/app/
COPY web/app/search-db/build.ts web/app/search-db/common.ts ./web/app/search-db/
COPY scripts/validate.ts scripts/catalog-validation.ts scripts/catalog-validation.test.ts ./scripts/
COPY scripts/merge_resources.ts scripts/cli-options.ts ./scripts/
RUN bun run validate && bun run build:catalog

FROM catalog-inputs AS build
COPY tsconfig.json LICENSE ./
COPY web ./web
COPY docs ./docs
COPY --from=compiled-catalog /app/web/.search ./web/.search
ARG NEXT_PUBLIC_SITE_URL=https://csbuddy.dev
ARG TELEGRAM_CHANNEL
ARG DISCORD_APPLICATION_ID
ARG UMAMI_SCRIPT_URL
ARG UMAMI_WEBSITE_ID
ARG CSBUDDY_BUILD_WORKERS=2
ARG NEXT_PUBLIC_CSBUDDY_DISABLED=""
ENV NEXT_TELEMETRY_DISABLED=1 CSBUDDY_STANDALONE=1
RUN --mount=type=cache,id=csbuddy-turbopack-${TARGETARCH},target=/app/web/.next/cache/turbopack,sharing=locked \
    sh web/run-next.sh build

# The web process uses HTTP response diagnostics published by Bun 1.5.
FROM oven/bun:1.5.0-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=bun:bun /app/web/.next/standalone ./
WORKDIR /app/web
COPY --from=build --chown=bun:bun /app/web/.next/static ./.next/static
COPY --from=build --chown=bun:bun /app/web/.search ./.search
COPY --from=build --chown=bun:bun /app/web/public ./public
COPY --chown=bun:bun web/scripts/ready.js ./ready.js
COPY --chown=bun:bun web/scripts/serve.js ./serve.js
ENV BUN_CONFIG_DNS_TIME_TO_LIVE_SECONDS=1 CSBUDDY_BACKEND_WAIT=1
RUN mkdir /storage /outbound /metrics && chown bun:bun /storage /outbound /metrics
USER bun
EXPOSE 3000
HEALTHCHECK --interval=5s --timeout=4s --start-period=20s --retries=4 CMD ["bun","ready.js"]
CMD ["bun", "serve.js"]
