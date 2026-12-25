#!/usr/bin/env bash
# Format, lint and type-check the files that differ from the T3 Code release this fork is based on.
source "$(dirname "$0")/env.sh"
base=$(git describe --tags --abbrev=0 --match 'v*')
mapfile -t files < <({ git diff --name-only --diff-filter=d "$base" -- apps packages; git ls-files -o --exclude-standard -- apps packages; } | grep -E '\.(ts|tsx)$' | sort -u)
[ ${#files[@]} -eq 0 ] && { echo "No changed code."; exit 0; }
vp exec effect-tsgo vp check "$@" "${files[@]}"
