import { isElementOfAnyWindow } from "./ownerWindow";

/**
 * Whether a key pressed on `target` is for the split view column that holds `element`. The main
 * column takes the keys pressed outside every column. Without split view it is the only one.
 */
export function splitColumnOwnsKey(target: EventTarget | null, element: Element | null): boolean {
  const own = element?.closest("[data-split-column]");
  if (!own) return true;
  const focused = isElementOfAnyWindow(target) ? target.closest("[data-split-column]") : null;
  return (focused ?? own.ownerDocument.querySelector("div[data-split-column]")) === own;
}
