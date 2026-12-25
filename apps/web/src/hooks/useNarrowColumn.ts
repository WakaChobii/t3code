import { useEffect, useState } from "react";

import { observeResize } from "../lib/observeResize";

/** The chat column and the right panel need 360px each to sit side by side. */
const PANEL_BESIDE_CHAT_MIN_WIDTH = 720;

/** Whether a split column is too narrow to show the chat and its right panel at once. */
export function useNarrowColumn(element: HTMLElement | null, enabled: boolean): boolean {
  const [narrow, setNarrow] = useState(false);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- observes the column's width, which changes without a render
  useEffect(() => {
    if (!element || !enabled) return;
    const measure = () => setNarrow(element.clientWidth < PANEL_BESIDE_CHAT_MIN_WIDTH);
    measure();
    return observeResize(element, measure);
  }, [element, enabled]);
  return enabled && narrow;
}
