import { createMemoryHistory } from "@tanstack/react-router";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { DEFAULT_CLIENT_SETTINGS } from "@t3tools/contracts/settings";
import type * as Context from "effect/Context";
import { expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { AppRoot } from "~/AppRoot";
import "~/components/ChatView";
import "~/index.css";
import { __setClientSettingsForTests } from "~/hooks/useSettings";
import { getRouter } from "~/router";
import { exitSplit, setStacked, splitWith } from "~/threadSplitStore";
import {
  ENVIRONMENT_ID,
  installFakeEnvironment,
  threadWithHistory,
  type FakeDriver,
} from "../../../test/fakeEnvironment";
import { act, render } from "../../../test/render";

// oxlint-disable-next-line t3code/no-mock-soup-in-tests -- only the socket is fake, as in ChatView.browser.test.tsx; the whole app renders for real
vi.mock(
  "../../../../../packages/client-runtime/src/connection/driver.ts",
  async (importOriginal) => {
    const [actual, { fakeDriver }, Layer] = await Promise.all([
      importOriginal<{ readonly ConnectionDriver: Context.Key<unknown, FakeDriver> }>(),
      import("../../../test/fakeEnvironment"),
      import("effect/Layer"),
    ]);
    return { ...actual, layer: Layer.succeed(actual.ConnectionDriver, fakeDriver) };
  },
);

const DETAILS = "Toggle thread details panel";
const TERMINAL = "Toggle terminal drawer";
const PANEL = "Toggle right panel";

const columns = () => [...document.querySelectorAll<HTMLElement>("[data-split-column]")];
const shown = (element: Element) =>
  !element.closest("[inert]") && element.checkVisibility({ opacityProperty: true });
const button = (column: number, label: string) => {
  const matches = [
    ...columns()[column]!.querySelectorAll<HTMLElement>(`button[aria-label="${label}"]`),
  ].filter(shown);
  expect(matches, `${label} in column ${column}`).toHaveLength(1);
  return matches[0]!;
};
const pressed = (label: string) =>
  columns().map((_, column) => button(column, label).getAttribute("aria-pressed") === "true");
const detailsCards = () =>
  columns().map((column) => [...column.querySelectorAll("[data-thread-details-card]")].some(shown));

/**
 * Gives the header and tab bar the desktop app's window dragging, then lists the buttons that it
 * would swallow. Electron applies drag and no-drag boxes in document order and ignores z-index,
 * so the last box over a point wins.
 */
function buttonsUnderWindowDragging(): string[] {
  const bars = document.querySelectorAll("[data-chat-header], [data-right-panel-tabbar]");
  for (const bar of bars) bar.classList.add("drag-region");
  expect(getComputedStyle(bars[0]!).getPropertyValue("-webkit-app-region")).toBe("drag");
  const regions = [...document.querySelectorAll("*")].flatMap((element) => {
    const region = getComputedStyle(element).getPropertyValue("-webkit-app-region");
    return region === "drag" || region === "no-drag"
      ? [{ region, box: element.getBoundingClientRect() }]
      : [];
  });
  return columns().flatMap((column, index) =>
    [...column.querySelectorAll("button")].filter(shown).flatMap((element) => {
      const { left, top, width, height } = element.getBoundingClientRect();
      const x = left + width / 2;
      const y = top + height / 2;
      const last = regions.findLast(
        ({ box }) => x >= box.left && x < box.right && y >= box.top && y < box.bottom,
      );
      return last?.region === "drag" ? [`${index}: ${element.ariaLabel}`] : [];
    }),
  );
}

// Panel state is kept per thread, so each test gets its own threads.
let run = 0;

async function renderSplit(peers: number) {
  run += 1;
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith("t3code:split-sizes:")) localStorage.removeItem(key);
  }
  const threads = ["main", "second", "third"].map((name) =>
    threadWithHistory(`thread-${name}-${run}`, 1),
  );
  const environment = installFakeEnvironment(threads);
  __setClientSettingsForTests({
    ...DEFAULT_CLIENT_SETTINGS,
    onboardingCompletedAt: "2026-01-01T00:00:00.000Z",
  });
  await page.viewport(1900, 900);
  const router = getRouter(
    createMemoryHistory({ initialEntries: [`/${ENVIRONMENT_ID}/${threads[0]!.id}`] }),
  );
  await router.load();
  const app = await render(<AppRoot router={router} />, { router: false });
  await expect.element(page.getByTestId("composer-editor").first()).toBeVisible();
  const [main, ...others] = threads.map((thread) => scopeThreadRef(ENVIRONMENT_ID, thread.id));
  const spare = others.splice(peers);
  for (const other of others) await act(() => splitWith(main!, other));
  await vi.waitFor(() => {
    expect(columns()).toHaveLength(peers + 1);
    for (const [column] of columns().entries()) button(column, PANEL);
  });
  return {
    add: async () => {
      await act(() => splitWith(main!, spare[0]!));
      await vi.waitFor(() => expect(columns()).toHaveLength(peers + 2));
    },
    [Symbol.asyncDispose]: async () => {
      await act(() => exitSplit());
      await app[Symbol.asyncDispose]();
      environment[Symbol.dispose]();
    },
  };
}

const click = (column: number, label: string) => act(() => button(column, label).click());

it.each([1, 2])(
  "title bar buttons take clicks in every column beside %i threads",
  async (peers) => {
    await using _split = await renderSplit(peers);
    expect(buttonsUnderWindowDragging()).toEqual([]);
    // The main column's buttons once became part of the title bar when its panel opened.
    for (const [column] of columns().entries()) {
      await click(column, PANEL);
      // The panel has finished sliding in once its tab bar reaches the end of the column.
      await vi.waitFor(() => {
        expect(pressed(PANEL)[column]).toBe(true);
        const bar = columns()[column]!.querySelector("[data-right-panel-tabbar]")!;
        expect(bar.getBoundingClientRect().width).toBeGreaterThan(300);
        const end = columns()[column]!.getBoundingClientRect().right;
        expect(Math.abs(bar.getBoundingClientRect().right - end)).toBeLessThan(2);
      });
      expect(buttonsUnderWindowDragging()).toEqual([]);
    }
    for (const [column] of columns().entries()) await click(column, PANEL);
    await vi.waitFor(() => expect(pressed(PANEL)).toEqual(columns().map(() => false)));
  },
);

it("each column keeps its own thread details open until they are toggled off", async () => {
  await using _split = await renderSplit(2);
  expect(detailsCards()).toEqual([false, false, false]);
  await click(0, DETAILS);
  await click(2, DETAILS);
  await vi.waitFor(() => expect(detailsCards()).toEqual([true, false, true]));
  await page.getByTestId("composer-editor").nth(1).click();
  expect(detailsCards()).toEqual([true, false, true]);
  expect(pressed(DETAILS)).toEqual([true, false, true]);
  await click(0, DETAILS);
  await vi.waitFor(() => expect(detailsCards()).toEqual([false, false, true]));
});

it("details and terminal come out from behind a panel that covers its column", async () => {
  await using _split = await renderSplit(2);
  await click(0, PANEL);
  await vi.waitFor(() => expect(pressed(PANEL)).toEqual([true, false, false]));
  await click(0, DETAILS);
  await vi.waitFor(() => expect(detailsCards()).toEqual([true, false, false]));
  expect(pressed(PANEL)).toEqual([false, false, false]);

  await click(1, PANEL);
  await vi.waitFor(() => expect(pressed(PANEL)).toEqual([false, true, false]));
  await click(1, TERMINAL);
  await vi.waitFor(() => expect(pressed(TERMINAL)).toEqual([false, true, false]));
  expect(pressed(PANEL)).toEqual([false, false, false]);
});

const dividers = () => [...document.querySelectorAll<HTMLElement>("[data-split-resize]")];
const sizes = (side: "width" | "height" = "width") =>
  columns().map((column) => Math.round(column.getBoundingClientRect()[side]));
const expectSizes = (expected: number[], side?: "width" | "height") =>
  // Each drag can round to the next pixel.
  vi.waitFor(() => {
    for (const [index, size] of sizes(side).entries()) {
      expect(Math.abs(size - expected[index]!), `${sizes(side)} vs ${expected}`).toBeLessThan(6);
    }
  });

/** Presses the middle of a divider with a real mouse, moves it and lets go. */
async function dragDivider(index: number, by: { x?: number; y?: number }) {
  const divider = dividers()[index]!;
  const { width, height } = divider.getBoundingClientRect();
  const from = { x: width / 2, y: height / 2 };
  await userEvent.dragAndDrop(divider, document.body, {
    sourcePosition: from,
    targetPosition: {
      // The mouse cannot leave the page.
      x: Math.min(
        window.innerWidth - 2,
        Math.max(1, divider.getBoundingClientRect().left + from.x + (by.x ?? 0)),
      ),
      y: divider.getBoundingClientRect().top + from.y + (by.y ?? 0),
    },
    steps: 5,
  });
}

it("dragging a divider resizes only the panes beside it, down to a minimum", async () => {
  await using _split = await renderSplit(2);
  const [first, second, third] = sizes() as [number, number, number];
  expect(Math.abs(first - third)).toBeLessThan(3);

  await dragDivider(0, { x: 150 });
  await expectSizes([first + 150, second - 150, third]);
  await dragDivider(1, { x: -60 });
  await expectSizes([first + 150, second - 210, third + 60]);

  // The panes keep the sizes, and their buttons still work beside the dividers.
  expect(buttonsUnderWindowDragging()).toEqual([]);

  await dragDivider(0, { x: -1000 });
  await expectSizes([340, first + second - 60 - 340, third + 60]);

  await userEvent.dblClick(dividers()[1]!);
  await expectSizes([first, second, third]);

  // The last pane stops earlier, because the window's own buttons sit in its header.
  document.documentElement.style.setProperty("--workspace-native-controls-inset", "140px");
  try {
    await dragDivider(1, { x: 1000 });
    await expectSizes([first, second + third - 480, 480]);
  } finally {
    document.documentElement.style.removeProperty("--workspace-native-controls-inset");
  }
});

it("each arrangement remembers its own sizes", async () => {
  await using split = await renderSplit(1);
  const [first, second] = sizes() as [number, number];
  await dragDivider(0, { x: 200 });
  await expectSizes([first + 200, second - 200]);
  await split.add();
  const third = (first + second) / 3;
  await expectSizes([third, third, third]);
  await click(2, "Close");
  await expectSizes([first + 200, second - 200]);
});

it("stacked panes resize up and down, and the arrow keys move a divider", async () => {
  await using _split = await renderSplit(1);
  dividers()[0]!.focus();
  const [left, right] = sizes() as [number, number];
  await userEvent.keyboard("{ArrowLeft}");
  await expectSizes([left - 40, right + 40]);
  await act(() => setStacked(true));
  try {
    await vi.waitFor(() => expect(dividers()[0]!.ariaOrientation).toBe("horizontal"));
    const [top, bottom] = sizes("height") as [number, number];
    expect(Math.abs(top - bottom)).toBeLessThan(3);
    await dragDivider(0, { y: 120 });
    await expectSizes([top + 120, bottom - 120], "height");
  } finally {
    await act(() => setStacked(false));
  }
  await expectSizes([left - 40, right + 40]);
});
