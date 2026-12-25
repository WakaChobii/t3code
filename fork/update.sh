#!/usr/bin/env bash
# Usage: fork/update.sh v0.1.18   Merges that T3 Code release into this fork.
set -euo pipefail
source "$(dirname "$0")/env.sh"
tag=${1:?give the release tag that matches the installed app, such as v0.1.18}
[ -z "$(git status --porcelain)" ] || { echo "Commit your changes first."; exit 1; }
git fetch --no-tags --filter=blob:none upstream tag "$tag"
# GitHub's git server is very slow here, so get file contents from its CDN. Git verifies every one.
work=$(mktemp -d); w=$(cygpath -m "$work")
python fork/blobs.py prep . "$tag" "$w"
[ ! -s "$work/cfg" ] || curl -sf -Z --parallel-max 24 --retry 3 -K "$w/cfg" || echo "Some files failed; git will fetch them."
python fork/blobs.py verify . "$tag" "$w"
rm -rf "$work"
git merge --no-edit "$tag"
