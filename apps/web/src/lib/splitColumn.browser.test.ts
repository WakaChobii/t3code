import { expect, it } from "vite-plus/test";

import { splitColumnOwnsKey } from "./splitColumn";

it("gives a key to the focused split column, and to the main one outside every column", () => {
  const root = document.createElement("div");
  root.innerHTML = `<button id="outside"></button>
    <div data-split-column><button id="main"></button></div>
    <section data-split-column><button id="side"></button></section>`;
  document.body.append(root);
  const at = (id: string) => root.querySelector(`#${id}`);
  const owners = (target: string) =>
    ["main", "side"].filter((column) => splitColumnOwnsKey(at(target), at(column)));
  expect(owners("main")).toEqual(["main"]);
  expect(owners("side")).toEqual(["side"]);
  expect(owners("outside")).toEqual(["main"]);
  root.remove();
});
