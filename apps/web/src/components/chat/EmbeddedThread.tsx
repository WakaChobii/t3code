import type { ScopedThreadRef } from "@t3tools/contracts";
import { useNavigate } from "@tanstack/react-router";
import { useGT } from "gt-react";
import { useEffect, useEffectEvent } from "react";

import { ComposerHandleContext } from "../../composerHandleContext";
import type { SideChatParentPanel } from "../../lib/sideChatPane";
import { showPanelOnPage } from "../../rightPanelStore";
import { useQuietThreadShell } from "../../state/entities";
import { useEnvironmentQuery } from "../../state/query";
import { useEnvironmentShellStatus } from "../../state/shell";
import { threadFamilies } from "../../state/threads";
import { useThreadPopout } from "../../threadPopoutStore";
import { buildThreadRouteParams, isThreadRouteSnapshotAuthoritative } from "../../threadRoutes";
import ChatView from "../ChatView";
import { PoppedOutThreadState } from "../ThreadPopoutHost";
import { useOpenThreadFamily } from "../ThreadRouteView";
import { BackgroundThreadContext } from "./backgroundThread";

export function EmbeddedThread({
  threadRef,
  onGone,
}: {
  readonly threadRef: ScopedThreadRef;
  /** Runs once the thread turns out to be archived or deleted. */
  readonly onGone?: () => void;
}) {
  const gt = useGT();
  const navigate = useNavigate();
  const shell = useQuietThreadShell(threadRef);
  const shellLive = isThreadRouteSnapshotAuthoritative(
    useEnvironmentShellStatus(threadRef.environmentId),
  );
  // The shell can omit a settled thread, so only the thread's family says whether it is gone.
  const missing = shellLive && shell === null;
  useOpenThreadFamily(threadRef, missing);
  const family = useEnvironmentQuery(
    missing ? threadFamilies.familyAtom(threadRef.environmentId, threadRef.threadId) : null,
  );
  const gone = missing && family.isSuccess && !family.isPending;
  const reportGone = useEffectEvent(() => onGone?.());
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- the thread's removal arrives from the server, with no event here to act on
  useEffect(() => {
    if (gone) reportGone();
  }, [gone]);
  const poppedOut = useThreadPopout(threadRef) !== undefined;
  const openFull = () =>
    void navigate({ to: "/$environmentId/$threadId", params: buildThreadRouteParams(threadRef) });
  // The side panel and the terminal drawer belong to the full thread view, so both lead there.
  const panel: SideChatParentPanel = { hostRef: threadRef, showPage: openFull };
  const showPanel = useEffectEvent(openFull);
  const { environmentId, threadId } = threadRef;
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- registers this thread's page with the panel store while the embedded chat is visible
  useEffect(() => {
    // A popped-out thread shows its own panel.
    if (poppedOut) return;
    return showPanelOnPage({ environmentId, threadId }, () => showPanel());
  }, [environmentId, poppedOut, threadId]);
  if (poppedOut) return <PoppedOutThreadState threadRef={threadRef} />;
  return shell === null ? (
    <p className="p-3 text-xs text-muted-foreground" role="status">
      {family.error ?? (gone ? gt`This thread is no longer there.` : gt`Loading the thread…`)}
    </p>
  ) : (
    <BackgroundThreadContext value>
      <ComposerHandleContext value={null}>
        <ChatView
          environmentId={threadRef.environmentId}
          threadId={threadRef.threadId}
          routeKind="server"
          embedded={panel}
        />
      </ComposerHandleContext>
    </BackgroundThreadContext>
  );
}
