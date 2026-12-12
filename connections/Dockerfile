FROM oven/bun:1.4.5 AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY shared ./shared
COPY web/app ./web/app
COPY web/tailwind.css ./web/
COPY worker/download.ts ./worker/download.ts
COPY connections ./connections
COPY webhooks ./webhooks
COPY security ./security
RUN bun connections/build.ts
FROM oven/bun:1.4.5-slim
COPY --from=build /app/.cache/private/csbuddy-connections /usr/local/bin/
RUN mkdir /data && chown bun:bun /data
USER bun
ENV PRIVATE_CONTAINER=1 PRIVATE_STORAGE=/data PRIVATE_KEY_FILE=/run/secrets/recovery
ENTRYPOINT ["csbuddy-connections"]
