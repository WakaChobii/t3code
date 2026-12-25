# Source this first. Uses the project's own Node and pnpm without touching the system ones.
export VP_HOME="$LOCALAPPDATA/t3-fork-tools/vite-plus"
export PATH="$(cygpath "$VP_HOME")/bin:$PATH"
cd "$(dirname "${BASH_SOURCE[0]}")/.."
