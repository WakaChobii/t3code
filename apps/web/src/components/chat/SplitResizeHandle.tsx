import { useGT } from "gt-react";
import type { KeyboardEvent } from "react";

import { useResizeDrag } from "../../hooks/useResizeDrag";
import { cn } from "../../lib/utils";
import { SPLIT_DRAG_SIZE_PROPERTY, toShares } from "./splitPaneSizes";

const KEYBOARD_STEP = 40;

/** The panes around the divider after pane `index`, measured, with ways to size the pair. */
function measurePanes(handle: HTMLElement, index: number, stacked: boolean) {
  const panes = [
    ...handle.parentElement!.querySelectorAll<HTMLElement>(":scope > [data-split-column]"),
  ];
  const pixels = panes.map((pane) => {
    const { width, height } = pane.getBoundingClientRect();
    return stacked ? height : width;
  });
  const before = pixels[index]!;
  const pair = before + pixels[index + 1]!;
  const [min, minAfter] = [panes[index]!, panes[index + 1]!].map((pane) => {
    const style = getComputedStyle(pane);
    return Number.parseFloat(stacked ? style.minHeight : style.minWidth);
  }) as [number, number];
  return {
    before,
    bounds: { min, max: Math.max(min, pair - minAfter) },
    sharesFor: (size: number) => toShares(pixels.with(index, size).with(index + 1, pair - size)),
    apply: (shares: readonly number[]) =>
      panes.forEach((pane, position) => {
        pane.style.setProperty(SPLIT_DRAG_SIZE_PROPERTY, String(shares[position]));
      }),
    reset: () => panes.forEach((pane) => pane.style.removeProperty(SPLIT_DRAG_SIZE_PROPERTY)),
  };
}

/** The divider between two split panes. Drag it, use the arrow keys, or double-click for even sizes. */
export function SplitResizeHandle({
  index,
  order,
  sizes,
  stacked,
  onResize,
}: {
  /** The pane before the divider. */
  index: number;
  order: number;
  sizes: readonly number[];
  stacked: boolean;
  onResize: (sizes: readonly number[] | null) => void;
}) {
  const gt = useGT();
  const drag = useResizeDrag<HTMLDivElement>((event) => {
    const { before, bounds, sharesFor, apply, reset } = measurePanes(
      event.currentTarget,
      index,
      stacked,
    );
    return {
      width: before,
      edge: stacked ? "bottom" : "right",
      bounds,
      // Straight to the DOM: rendering every chat on each frame would make the drag lag.
      resize(size) {
        apply(sharesFor(size));
        return size;
      },
      finish(size, moved) {
        if (moved) onResize(sharesFor(size));
      },
      cleanup: reset,
    };
  });
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const step =
      event.key === (stacked ? "ArrowUp" : "ArrowLeft")
        ? -KEYBOARD_STEP
        : event.key === (stacked ? "ArrowDown" : "ArrowRight")
          ? KEYBOARD_STEP
          : 0;
    if (step === 0) return;
    event.preventDefault();
    event.stopPropagation();
    const { before, bounds, sharesFor } = measurePanes(event.currentTarget, index, stacked);
    onResize(sharesFor(Math.max(bounds.min, Math.min(bounds.max, before + step))));
  };
  const before = sizes[index]!;
  return (
    <div
      role="separator"
      tabIndex={0}
      aria-label={gt`Resize split panes`}
      aria-orientation={stacked ? "horizontal" : "vertical"}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round((100 * before) / (before + sizes[index + 1]!))}
      data-split-resize
      style={{ order }}
      // Takes no layout space: it straddles the border, mostly on the side without a scrollbar.
      className={cn(
        "group/divider relative z-40 shrink-0 touch-none outline-none select-none [-webkit-app-region:no-drag]",
        stacked
          ? "-mt-[3px] -mb-[5px] h-2 cursor-row-resize"
          : "-mr-[5px] -ml-[3px] w-2 cursor-col-resize",
      )}
      // Dragging keeps the cursor in the message being typed.
      onMouseDown={(event) => event.preventDefault()}
      onDoubleClick={() => onResize(null)}
      onKeyDown={onKeyDown}
      ref={drag.ref}
      onPointerDown={drag.onPointerDown}
      onPointerMove={drag.onPointerMove}
      onPointerUp={drag.onPointerUp}
      onPointerCancel={drag.onPointerCancel}
      onLostPointerCapture={drag.onLostPointerCapture}
    >
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute bg-transparent transition-colors duration-150 group-hover/divider:bg-primary/40 group-focus-visible/divider:bg-primary/60 group-active/divider:bg-primary/60",
          stacked ? "inset-x-0 top-[2.5px] h-0.5" : "inset-y-0 left-[2.5px] w-0.5",
        )}
      />
    </div>
  );
}
