#!/bin/sh
set -eu

# Run Next.js inside web/ while keeping local storage and editorial data at the repository root.
case "${CSBUDDY_STORAGE:-.storage}" in
  /*) ;;
  *) CSBUDDY_STORAGE="$PWD/${CSBUDDY_STORAGE:-.storage}" ;;
esac
CSBUDDY_RESOURCE_ROOT="$PWD/data/resources"
export CSBUDDY_STORAGE CSBUDDY_RESOURCE_ROOT

cd web
exec bun --bun ../node_modules/next/dist/bin/next "$@"
