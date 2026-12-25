#!/usr/bin/env bash
# Installs only what the web interface and its checks need (skips the mobile and desktop apps).
source "$(dirname "$0")/env.sh"
vp i --frozen-lockfile --filter @t3tools/monorepo --filter "@t3tools/web..." --filter "./oxlint-plugin-t3code" --filter "./scripts"
