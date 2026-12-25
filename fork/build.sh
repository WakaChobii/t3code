#!/usr/bin/env bash
# Builds the interface into apps/web/dist. T3 Code reloads by itself when this finishes.
source "$(dirname "$0")/env.sh"
unset VITE_HTTP_URL VITE_WS_URL
cd apps/web && vp build
