import { scopedThreadKey } from "@t3tools/client-runtime/environment";
import { threadKey } from "@t3tools/client-runtime/state/entities";
import { splitCapacity, splitLayout } from "@t3tools/client-runtime/state/thread-split";
import type { ScopedThreadRef } from "@t3tools/contracts";
import { useNavigate } from "@tanstack/react-router";
import { useGT } from "gt-react";
import { ArrowUpRightIcon, Columns2Icon, Rows2Icon, XIcon } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

import { observeResize } from "../../lib/observeResize";
import { useHiddenThreadKeys, useQuietThreadShell } from "../../state/entities";
import { buildThreadRouteParams } from "../../threadRoutes";
import { appAtomRegistry } from "../../rpc/atomRegistry";
import { closeSplit, splitCapacityAtom, useThreadSplit } from "../../threadSplitStore";
import { EmbeddedThread } from "./EmbeddedThread";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import { Button } from "../ui/button";
import { SubagentPaneHeader } from "./SideThreadPane";

const COLUMN = "relative flex min-h-0 min-w-0 flex-1 overflow-hidden";
// The panel toggles sit in the window's corner; in split view each column has its own.
const SPLIT_COLUMN = "[&_[data-workspace-titlebar-controls]]:absolute";
// Only the column under the window's own buttons keeps clear of them.
const AWAY_FROM_WINDOW_CONTROLS = {
  "--workspace-native-controls-inset": "0px",
  "--workspace-controls-right": "0.75rem",
} as CSSProperties;
const BELOW_TITLE_BAR = {
  ...AWAY_FROM_WINDOW_CONTROLS,
  "--workspace-controls-top": "0px",
} as CSSProperties;

// Measures the space every column shares, which excludes the sidebar.
function observeSplitSize(row: HTMLDivElement) {
  const stop = observeResize(row, ([entry]) => {
    if (!entry) return;
    const { width, height } = entry.contentRect;
    const capacity = splitCapacity(width, height);
    const current = appAtomRegistry.get(splitCapacityAtom);
    if (current.columns !== capacity.columns || current.canStack !== capacity.canStack) {
      appAtomRegistry.set(splitCapacityAtom, capacity);
    }
  });
  return () => {
    stop();
    appAtomRegistry.set(splitCapacityAtom, splitCapacity(0, 0));
  };
}

export function SplitThreadPanes({
  main,
  children,
}: {
  main: ScopedThreadRef | null;
  children: ReactNode;
}) {
  const gt = useGT();
  const split = useThreadSplit();
  const layout = main ? splitLayout(split, main) : null;
  return (
    <div
      ref={main ? observeSplitSize : undefined}
      data-thread-split-main={main ? scopedThreadKey(main) : undefined}
      className={`group/split relative flex min-h-0 min-w-0 flex-1 ${layout?.stacked ? "flex-col" : ""}`}
    >
      <div
        data-split-column
        className={`${COLUMN} ${layout?.visible.length ? SPLIT_COLUMN : ""}`}
        style={layout?.visible.length && !layout.stacked ? AWAY_FROM_WINDOW_CONTROLS : undefined}
      >
        {children}
      </div>
      {layout?.visible.map((ref, index) => (
        <SplitThread
          key={scopedThreadKey(ref)}
          threadRef={ref}
          stacked={layout.stacked}
          last={index === layout.visible.length - 1}
        />
      ))}
      {layout?.canAdd ? (
        <div
          role="status"
          className="pointer-events-none absolute right-2 bottom-2 z-40 hidden items-center justify-center rounded-2xl border-2 border-dashed border-primary/60 bg-primary/10 group-data-[thread-context-over=split]/split:top-2 group-data-[thread-context-over=split]/split:w-(--split-preview-width) group-data-[thread-context-over=split]/split:flex group-data-[thread-context-over=below]/split:inset-x-2 group-data-[thread-context-over=below]/split:top-1/2 group-data-[thread-context-over=below]/split:flex"
          style={
            {
              "--split-preview-width": `calc(${100 / (layout.visible.length + 2)}% - 1rem)`,
            } as CSSProperties
          }
        >
          <span className="flex items-center gap-2 rounded-full border border-primary/25 bg-background/95 px-4 py-2.5 text-sm font-medium shadow-lg">
            <Columns2Icon
              aria-hidden
              className="size-4 text-primary group-data-[thread-context-over=below]/split:hidden"
            />
            <Rows2Icon
              aria-hidden
              className="hidden size-4 text-primary group-data-[thread-context-over=below]/split:block"
            />
            {gt`Open in split view`}
          </span>
        </div>
      ) : null}
    </div>
  );
}

export function SplitThread({
  threadRef,
  stacked = false,
  last = false,
  onSelect,
}: {
  threadRef: ScopedThreadRef;
  stacked?: boolean;
  last?: boolean;
  /** In the picker only the header is shown, including for panes that no longer fit. */
  onSelect?: () => void;
}) {
  const gt = useGT();
  const navigate = useNavigate();
  const close = () => closeSplit(threadRef);
  const shell = useQuietThreadShell(threadRef);
  const hidden = useHiddenThreadKeys().has(threadKey(threadRef));
  const unavailable = hidden || shell?.archivedAt != null || shell?.deletedAt != null;
  const title = unavailable ? gt`Thread unavailable` : shell?.title || gt`Untitled thread`;
  const open = () => {
    onSelect?.();
    void navigate({ to: "/$environmentId/$threadId", params: buildThreadRouteParams(threadRef) });
  };
  const header = (
    <SubagentPaneHeader
      title={title}
      onOpenInMainView={unavailable ? undefined : open}
      onClose={close}
    />
  );
  if (onSelect) return header;
  const actions = (
    <div className="ml-1 flex items-center">
      <SharedTooltipTrigger
        render={
          <Button
            variant="ghost-muted"
            size="icon-xs"
            className="[-webkit-app-region:no-drag]"
            aria-label={gt`Open in main view`}
            onClick={open}
          >
            <ArrowUpRightIcon />
          </Button>
        }
        label={gt`Open in main view`}
        side="bottom"
      />
      <Button
        variant="ghost-muted"
        size="icon-xs"
        className="[-webkit-app-region:no-drag]"
        aria-label={gt`Close`}
        onClick={close}
      >
        <XIcon />
      </Button>
    </div>
  );
  return (
    <section
      data-side-chat-pane
      data-split-column
      // Takes focus on a click outside its controls, so Escape and typing stay out of the main chat.
      tabIndex={-1}
      aria-label={title}
      className={`${COLUMN} ${SPLIT_COLUMN} [--split-column-actions-width:4rem] flex-col border-border outline-none ${stacked ? "border-t" : "border-l"}`}
      style={stacked ? BELOW_TITLE_BAR : last ? undefined : AWAY_FROM_WINDOW_CONTROLS}
    >
      {unavailable ? (
        header
      ) : (
        <EmbeddedThread
          threadRef={threadRef}
          onGone={close}
          header={header}
          column={{ actions, titleBar: !stacked }}
        />
      )}
    </section>
  );
}
