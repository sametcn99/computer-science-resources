FROM oven/bun:1.4.5 AS dependencies
WORKDIR /app
ARG TARGETARCH
COPY package.json bun.lock ./
RUN --mount=type=cache,id=csbuddy-bun-${TARGETARCH},target=/root/.bun/install/cache,sharing=locked \
    bun install --frozen-lockfile

FROM dependencies AS catalog-inputs
COPY app ./app
COPY data ./data
COPY scripts ./scripts

FROM catalog-inputs AS worker-build
RUN bun scripts/metadata-catalog.ts && \
    bun build scripts/worker.ts --target=bun --external sharp --outfile=worker.js --minify

ARG RSS_BUILD_SECONDS=30
RUN --mount=type=cache,id=csbuddy-rss-seed,target=/app/.search,sharing=locked \
    bun run build:rss && cp .search/feeds.sqlite /app/feeds.sqlite

FROM oven/bun:1.4.5-slim AS worker
WORKDIR /app
COPY --from=worker-build /app/sites.input /app/worker.js /app/feeds.sqlite ./
COPY --from=worker-build /app/node_modules/sharp ./node_modules/sharp
COPY --from=worker-build /app/node_modules/@img ./node_modules/@img
COPY --from=worker-build /app/node_modules/detect-libc ./node_modules/detect-libc
COPY --from=worker-build /app/node_modules/semver ./node_modules/semver
RUN mkdir /storage && chown bun:bun /storage
ENV RSS_STORAGE=/storage/rss RSS_SEED=/app/feeds.sqlite METADATA_CATALOG=/app/sites.input CSBUDDY_METADATA_DB=/storage/metadata/metadata.sqlite METADATA_PUBLIC_DIR=/storage/metadata/public
USER bun
CMD ["bun", "worker.js", "--watch"]

FROM catalog-inputs AS build
COPY next.config.ts proxy.ts tsconfig.json ./
COPY pages ./pages
COPY public ./public
ARG NEXT_PUBLIC_SITE_URL=https://csbuddy.dev
ARG UMAMI_SCRIPT_URL
ARG UMAMI_WEBSITE_ID
ARG CSBUDDY_BUILD_WORKERS=2
ENV NEXT_TELEMETRY_DISABLED=1 CSBUDDY_STANDALONE=1
RUN --mount=type=cache,id=csbuddy-turbopack-${TARGETARCH},target=/app/.next/cache/turbopack,sharing=locked \
    bun run validate && bun run build:site

FROM oven/bun:1.4.5-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=bun:bun /app/.next/standalone ./
COPY --from=build --chown=bun:bun /app/.next/static ./.next/static
COPY --from=build --chown=bun:bun /app/.search ./.search
COPY --from=build --chown=bun:bun /app/public ./public
RUN mkdir /storage && chown bun:bun /storage
USER bun
EXPOSE 3000
CMD ["bun", "server.js"]
