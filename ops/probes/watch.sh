#!/bin/bash
set -euo pipefail
: "${WEB_PREFIX:?}" "${BACKEND_ID:?}"
# Select only this project's containers. Never evaluate event payloads as commands.
docker events --filter type=container --filter event=create --filter event=kill \
  --filter event=die --filter event=start --format '{{.Actor.Attributes.name}}' |
while IFS= read -r name; do
  case "$name" in
    "$WEB_PREFIX"-*|*-"$BACKEND_ID"-*)
      # One window per minute, even when all backend services restart together.
      bucket=$(( $(date +%s) / 60 ))
      if [[ "$bucket" != "${previous:-}" ]]; then
        systemctl start --no-block "csbuddy-probe@$bucket.service"
        previous=$bucket
      fi
      ;;
  esac
done
