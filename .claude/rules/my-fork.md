# This is a personal fork of T3 Code

The user is customizing T3 Code for themselves. Explain things simply and avoid jargon.

## How it runs

- The user runs the official T3 Code desktop app. **View > Use Custom Frontend** points it at `C:\t3-fork\apps\web\dist`, so their threads, server and desktop shell stay official and only the interface is theirs.
- Only `apps/web` and the `packages/*` code it uses take effect. Changes to `apps/server` or `apps/desktop` do nothing here: say so before starting one, because it would need a full desktop build (Visual Studio Spectre libraries, a separate app identity, and a database backup).
- If the interface breaks: **View > Restore Bundled Frontend** (tap Alt to show the menu).

## Making a change

1. Work on branch `my-t3`. Put new code in new files where practical, which keeps updates easy to merge.
2. Run `bash fork/check.sh`, then the tests near the change: `source fork/env.sh && cd apps/web && vp test run <files>`.
3. Run `bash fork/build.sh`. The open T3 Code window reloads, which can lose unsent text, so tell the user first.
4. Commit, and push to `origin` when the user asks. The fork on GitHub is **public**: never commit personal data.

The PC has about 7 GB of RAM. Do not run checks, tests and builds at the same time, and never check the whole workspace.

## Updating from T3 Code

The fork must match the installed app's version (**About T3 Code**). After the app updates:

1. `bash fork/update.sh v<version>`, and resolve conflicts by keeping the fork's intent with upstream's new APIs.
2. `bash fork/install.sh`, then check, test and build as above.
3. Tell the user what is new and which conflicts were resolved.

To review what is new first: `git fetch --filter=blob:none upstream tag v<version> && git log --oneline <old tag>..v<version>`.
Never push to `upstream`, and never open a pull request there unless the user asks.

## Customizations so far

- **Split view**: from pingdotgg/t3code#65037, web part only, adapted to v0.1.17. If upstream ships its own, drop ours. Our changes on top: every split thread is a full column (`EmbeddedThread` with `column`) with its own header, details, terminal drawer and right panel; a column under 720px shows its panel in place of the chat; shortcuts act on the focused column (`lib/splitColumn.ts`); columns survive disconnects and close when their thread is archived or deleted.

  Dividers between panes (`SplitResizeHandle.tsx`) resize them; `splitPaneSizes.ts` remembers sizes per arrangement in local storage.

  In a column the details card is pinned until toggled off, and details and terminal bring the chat back when the panel covers it.

- **Title bar clicks**: the desktop app swallows clicks where a `drag-region` box comes later in the document than the button, whatever the z-index. A normal browser never shows this. `SplitThreadPanes.browser.test.tsx` checks it; run it after touching headers, panel tabs or their buttons.

`.repos/` is left out on purpose (sparse checkout); it is unused reference code.
