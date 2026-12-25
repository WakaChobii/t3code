import type { ScopedThreadRef } from "@t3tools/contracts";
import { useGT } from "gt-react";
import { type ReactNode, useEffect, useEffectEvent } from "react";

import { ComposerHandleContext } from "../../composerHandleContext";
import type { SplitColumn } from "../../lib/sideChatPane";
import { useQuietThreadShell } from "../../state/entities";
import { useEnvironmentQuery } from "../../state/query";
import { useEnvironmentShellStatus } from "../../state/shell";
import { threadFamilies } from "../../state/threads";
import { useThreadPopout } from "../../threadPopoutStore";
import { isThreadRouteSnapshotAuthoritative } from "../../threadRoutes";
import ChatView from "../ChatView";
import { PoppedOutThreadState } from "../ThreadPopoutHost";
import { useOpenThreadFamily } from "../ThreadRouteView";
import { BackgroundThreadContext } from "./backgroundThread";

/** A thread beside the main one in split view, with its own panels and terminal drawer. */
export function EmbeddedThread({
  threadRef,
  onGone,
  header,
  column,
}: {
  readonly threadRef: ScopedThreadRef;
  /** Runs once the thread turns out to be archived or deleted. */
  readonly onGone: () => void;
  /** Shown until the chat, which draws its own, is there. */
  readonly header: ReactNode;
  readonly column: SplitColumn;
}) {
  const gt = useGT();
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
  const reportGone = useEffectEvent(onGone);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- the thread's removal arrives from the server, with no event here to act on
  useEffect(() => {
    if (gone) reportGone();
  }, [gone]);
  const poppedOut = useThreadPopout(threadRef) !== undefined;
  if (poppedOut) {
    return (
      <>
        {header}
        <PoppedOutThreadState threadRef={threadRef} />
      </>
    );
  }
  return shell === null ? (
    <>
      {header}
      <p className="p-3 text-xs text-muted-foreground" role="status">
        {family.error ?? (gone ? gt`This thread is no longer there.` : gt`Loading the thread…`)}
      </p>
    </>
  ) : (
    <BackgroundThreadContext value>
      <ComposerHandleContext value={null}>
        <ChatView
          environmentId={threadRef.environmentId}
          threadId={threadRef.threadId}
          routeKind="server"
          embedded={{ hostRef: threadRef, column }}
        />
      </ComposerHandleContext>
    </BackgroundThreadContext>
  );
}
