#!/usr/bin/env bash
# Print a decision only after both GitHub reads succeed. No writes or local star cache.
set -euo pipefail
if [[ $# != 1 || ! $1 =~ ^[1-9][0-9]*$ ]]; then
  echo 'Usage: check-star.sh ISSUE_NUMBER' >&2
  exit 2
fi
repo=sametcn99/computer-science-resources
author_id=$(gh api "repos/$repo/issues/$1" |
  jq -er 'select(.pull_request == null) | .user.id | select(type == "number" and . > 0)')
status=$(gh api --paginate --slurp "repos/$repo/stargazers?per_page=100" |
  jq -er --argjson author "$author_id" '
    if type != "array" or length == 0 or any(.[]; type != "array") or any(.[][]; (.id | type) != "number")
    then error("Incomplete stargazer data")
    elif any(.[][]; .id == $author) then "starred"
    else "not-starred" end')
printf '%s\n' "$status"
