FROM oven/bun:1.4.5 AS build
WORKDIR /app
ARG TARGETARCH
COPY package.json bun.lock ./
RUN --mount=type=cache,id=csbuddy-bun-${TARGETARCH},target=/root/.bun/install/cache,sharing=locked \
    bun install --frozen-lockfile

COPY next.config.ts proxy.ts tsconfig.json ./
COPY app ./app
COPY data ./data
COPY public ./public
COPY scripts ./scripts
ARG NEXT_PUBLIC_SITE_URL=https://csbuddy.dev
ARG UMAMI_SCRIPT_URL
ARG UMAMI_WEBSITE_ID
ARG CSBUDDY_BUILD_WORKERS=2
ARG CSBUDDY_REFRESH_SNAPSHOTS=0
ENV NEXT_TELEMETRY_DISABLED=1 CSBUDDY_STANDALONE=1
RUN --mount=type=cache,id=csbuddy-turbopack-${TARGETARCH},target=/app/.next/cache/turbopack,sharing=locked \
    if [ "$CSBUDDY_REFRESH_SNAPSHOTS" = "1" ]; then \
      bun run refresh:ranks && bun run build; \
    else \
      bun run validate && bun run build:site; \
    fi

FROM oven/bun:1.4.5-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=bun:bun /app/.next/standalone ./
COPY --from=build --chown=bun:bun /app/.next/static ./.next/static
COPY --from=build --chown=bun:bun /app/data/resources ./data/resources
COPY --from=build --chown=bun:bun /app/public ./public
USER bun
EXPOSE 3000
CMD ["bun", "server.js"]
