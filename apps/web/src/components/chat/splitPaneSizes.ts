import * as Schema from "effect/Schema";
import type { CSSProperties } from "react";

import { useLocalStorage, writeLocalStorageValue } from "../../hooks/useLocalStorage";

/**
 * How far a divider can shrink a pane: a readable chat with all of its header buttons, which move
 * over for the window's own buttons in the last column.
 */
const MIN_PANE_WIDTH = "calc(340px + var(--workspace-native-controls-inset))";
const MIN_PANE_HEIGHT = "200px";

const StoredSizes = Schema.NullOr(Schema.Array(Schema.Finite));

/**
 * Each pane's share of the split, 1 being an even share. Every arrangement (2, 3 or 4 columns, or
 * stacked) remembers its own, by position, so opening another thread and closing it again brings
 * the earlier sizes back.
 */
export function useSplitSizes(count: number, stacked: boolean) {
  const key = `t3code:split-sizes:${stacked ? "stacked" : "columns"}-${count}`;
  const [stored] = useLocalStorage(key, null, StoredSizes);
  const usable = stored?.length === count && stored.every((size) => size > 0);
  const sizes: readonly number[] = usable ? stored : Array.from({ length: count }, () => 1);
  return {
    sizes,
    /** Null goes back to even sizes. */
    setSizes: (next: readonly number[] | null) =>
      writeLocalStorageValue(key, next, null, StoredSizes, { keepRejected: true }),
  };
}

/** Overrides a pane's size during a drag; index.css keeps it from inheriting into the chat. */
export const SPLIT_DRAG_SIZE_PROPERTY = "--split-drag-size";

export function splitPaneStyle(size: number, stacked: boolean): CSSProperties {
  return {
    flexGrow: `var(${SPLIT_DRAG_SIZE_PROPERTY}, ${size})`,
    // Holds when the window shrinks after a drag.
    ...(stacked ? { minHeight: MIN_PANE_HEIGHT } : { minWidth: MIN_PANE_WIDTH }),
  };
}

/** Measured pixels as shares, rounded so that they render the same as they are stored. */
export function toShares(pixels: readonly number[]): number[] {
  const even = pixels.reduce((sum, size) => sum + size, 0) / pixels.length;
  return pixels.map((size) => Math.round((size / even) * 10_000) / 10_000);
}
