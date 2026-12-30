// @vitest-environment happy-dom
import { beforeEach, expect, test } from "vitest";
import { isSaid, type Said, type Shown, shown } from "../src/tab/commitMessages.ts";
import { page } from "../src/page.ts";
import { commitPanel } from "../webview/commit.ts";

let said: Said[], hear: (message: unknown) => void;
const show = (more: Partial<Shown> = {}) => hear({ show: { branch: "main", behind: 0, ahead: 0, message: "", n: 0, busy: false, button: { text: "Commit 2 files", does: "commit" }, ...more } });
const main = () => document.querySelector<HTMLButtonElement>(".bgroup .btn")!;
const box = () => document.querySelector("textarea")!;
const says = () => document.querySelector(".says")!;
const write = (text: string) => { box().value = text; box().dispatchEvent(new Event("input")); };

beforeEach(() => {
  said = [];
  hear = commitPanel(document.body, (s) => said.push(s));
});

test("a branch named <img src=x> shows as text", () => {
  show({ branch: "<img src=x>", says: "<b>1</b> file", button: { text: "<i>Commit</i>", does: "commit" } });
  expect(document.querySelector(".branch span")!.textContent).toBe("<img src=x>");
  expect(document.querySelector("img, b, i")).toBe(null);
});

test("an unknown message is dropped", () => {
  for (const wrong of [undefined, null, "main", 3, {}, { do: "deleteEverything" }, { do: ["main"] }, { message: 3, n: 1 }, { message: "x" }]) expect(isSaid(wrong)).toBe(false);
  for (const right of [{ do: "main" }, { do: "look" }, { message: "x", n: 1 }]) expect(isSaid(right)).toBe(true);
  show();
  for (const wrong of [undefined, null, "x", {}, { show: null }]) hear(wrong);
  expect(main().textContent).toBe("Commit 2 files");
});

test("the page's policy allows no address on the web", () => {
  const html = page((file) => `dist/${file}`, "vscode-resource:", "commit.js", "abc");
  const policy = /Content-Security-Policy" content="([^"]*)"/.exec(html)![1];
  expect(policy).toBe("default-src 'none'; style-src vscode-resource:; font-src vscode-resource:; script-src 'nonce-abc'");
  expect(html).not.toMatch(/https?:|unsafe/);
  expect(html.match(/<script/g)).toHaveLength(1);
  expect(html).toContain('<script nonce="abc"');
});

test.each([["Ctrl", { ctrlKey: true }], ["Cmd", { metaKey: true }]])("%s+Enter commits", (_, keys) => {
  show();
  write("a message");
  box().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", ...keys }));
  expect(said).toEqual([{ message: "a message", n: 1 }, { do: "main" }]);
});

test("Enter alone starts a new line", () => {
  show();
  write("a message");
  box().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
  expect(said).toHaveLength(1);
});

test('without a message it says "Write a message first" and the cursor is in the box', () => {
  show();
  main().click();
  expect(said).toEqual([]);
  expect(says().textContent).toBe("Write a message first");
  expect(document.activeElement).toBe(box());
  show();
  expect(says().textContent).toBe("Write a message first");
  write("done");
  expect((says() as HTMLElement).hidden).toBe(true);
});

test("a push needs no message", () => {
  show({ ahead: 1, button: { text: "Push 1 commit", does: "push" } });
  main().click();
  expect(said).toEqual([{ do: "main" }]);
  expect(document.querySelector("[aria-label='More ways to commit']")).toBeNull();
});

test("a message from Source Control shows, and never replaces what was typed since", () => {
  show({ message: "from there" });
  expect(box().value).toBe("from there");
  write("typed h");
  write("typed here");
  show({ message: "typed h", n: 1 });
  expect(box().value).toBe("typed here");
  show({ message: "", n: 2 });
  expect(box().value).toBe("");
});

test("nothing can be pressed while Git works", () => {
  show({ busy: true, ahead: 2 });
  write("x");
  said = [];
  main().click();
  for (const b of document.querySelectorAll("button")) if (!b.matches("[aria-label='Kiwame settings']")) expect(b.disabled).toBe(true);
  expect(said).toEqual([]);
});

test("with nothing to do the button is quiet", () => {
  show({ button: { text: "Nothing to commit", does: "none" } });
  expect(main().disabled).toBe(true);
  expect(main().classList.contains("idle")).toBe(true);
});

test("a bare commit shows its short id, without pull and push", () => {
  const what = shown({ root: {} as never, name: "r", commit: "a41c9e2f00", upstream: false, remote: true, ahead: 0, behind: 0, message: "", staged: [], notStaged: [], conflicts: [] }, "ok", { text: "Nothing to commit", does: "none" }, 0, false);
  expect(what.branch).toBe("a41c9e2");
  hear({ show: what });
  expect([...document.querySelectorAll<HTMLElement>(".top .btn")].map((b) => b.hidden)).toEqual([false, true, true, false]);
});

test("without a folder it says so and offers to open one", () => {
  hear({ show: shown(undefined, "noFolder", { text: "Open folder", does: "openFolder" }, 0, false) });
  expect(says().textContent).toBe("Open a folder first.");
  expect(document.querySelector<HTMLElement>(".top")!.hidden).toBe(true);
  expect(document.querySelector<HTMLElement>(".iw")!.hidden).toBe(true);
});

test("a button without a second one beside it keeps its corners", () => {
  show({ button: { text: "Push 1 commit", does: "push" } });
  expect(document.querySelectorAll(".bgroup .btn")).toHaveLength(1);
  show();
  expect(document.querySelectorAll(".bgroup .btn")).toHaveLength(2);
});
