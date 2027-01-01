#!/bin/sh
set -eu

# Run Next.js inside web/ while keeping local storage and editorial data at the repository root.
case "${CSBUDDY_STORAGE:-.storage}" in
  /*) ;;
  *) CSBUDDY_STORAGE="$PWD/${CSBUDDY_STORAGE:-.storage}" ;;
esac
CSBUDDY_RESOURCE_ROOT="$PWD/data/resources"
export CSBUDDY_STORAGE CSBUDDY_RESOURCE_ROOT

case "${1:-}" in
  dev|build)
    if [ "$1" = build ]; then
      (cd web && NODE_ENV=production bun scripts/build-downloads.ts)
    else
      (cd web && NODE_ENV=development bun scripts/build-downloads.ts)
    fi
    bun node_modules/.bin/tailwindcss --input web/tailwind.css --output web/.tailwind/csbuddy-tailwind.css
    mkdir -p web/public/start-kit
    bun node_modules/.bin/tailwindcss --input web/kit/offline.css --output web/public/start-kit/offline.css --minify
    bun web/scripts/build-notices.ts
    bun web/scripts/build-start.ts
    ;;
esac

case "${1:-}" in
  dev)
    bun node_modules/.bin/tailwindcss --input web/tailwind.css --output web/.tailwind/csbuddy-tailwind.css --watch=always &
    tailwind_pid=$!
    cd web
    bun --bun ../node_modules/next/dist/bin/next "$@" &
    next_pid=$!
    trap 'kill "$tailwind_pid" "$next_pid" 2>/dev/null || true' EXIT
    trap 'exit 130' INT
    trap 'exit 143' TERM
    wait "$next_pid"
    exit
    ;;
esac

cd web
exec bun --bun ../node_modules/next/dist/bin/next "$@"
