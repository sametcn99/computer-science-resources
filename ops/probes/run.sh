#!/bin/bash
set -euo pipefail
: "${WEB_PREFIX:?}"
image=$(docker ps -a --filter "name=^/${WEB_PREFIX}-" --format '{{.Image}}' | sed -n '1p')
exec docker run --rm --pull never --name "csbuddy-probe-$1" \
  --add-host csbuddy.dev:host-gateway --read-only --cap-drop ALL \
  --security-opt=no-new-privileges --memory 192m --cpus 0.5 --pids-limit 64 \
  --mount type=bind,src=/opt/csbuddy-probes/probe-deployment.mjs,dst=/probe.mjs,readonly \
  --user bun --entrypoint bun "${image:?no web image}" /probe.mjs 120 1
