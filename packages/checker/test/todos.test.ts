import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { TextDocument } from "vscode-languageserver-textdocument";
import type { TodosParams } from "../src/protocol.ts";
import { TodoSender } from "../src/todos.ts";
import type { Words } from "../src/rules/words.ts";
import { pair } from "./pair.ts";

const uri = "file:///a.ts";
const file = (text: string, version = 1) => TextDocument.create(uri, "typescript", version, text);

let words: Words;
let sent: TodosParams[];
let sender: TodoSender;
beforeEach(() => {
  vi.useFakeTimers();
  words = { TODO: "yellow", FIX: "blue" };
  sent = [];
  sender = new TodoSender((params) => sent.push(params), async () => ({ words }));
});
afterEach(() => {
  sender.dispose();
  vi.useRealTimers();
});
const names = () => sent.map((s) => s.todos.map((t) => t.name));

test("sends on opening", async () => {
  await sender.opened(file("a();\n// TODO: later"));
  expect(sent).toEqual([{
    uri, version: 1, todos: [{
      name: "TODO",
      word: { start: { line: 1, character: 3 }, end: { line: 1, character: 8 } },
      marks: { start: { line: 1, character: 0 }, end: { line: 1, character: 8 } },
      comment: { start: { line: 1, character: 0 }, end: { line: 1, character: 14 } },
    }],
  }]);
});

test("says nothing about a file that never had a word", async () => {
  await sender.opened(file("a();"));
  expect(sent).toEqual([]);
});

test("sends once, 300 ms after the last key", async () => {
  sender.changed(file("// TOD", 2));
  await vi.advanceTimersByTimeAsync(299);
  sender.changed(file("// TODO", 3));
  await vi.advanceTimersByTimeAsync(299);
  expect(sent).toEqual([]);
  await vi.advanceTimersByTimeAsync(1);
  expect(names()).toEqual([["TODO"]]);
});

test("carries the version of the text it read", async () => {
  sender.changed(file("// TODO", 7));
  await vi.advanceTimersByTimeAsync(300);
  expect(sent[0]?.version).toBe(7);
});

test("sends an empty list when the last word goes, once", async () => {
  await sender.opened(file("// TODO"));
  for (const version of [2, 3]) {
    sender.changed(file("//", version));
    await vi.advanceTimersByTimeAsync(300);
  }
  expect(names()).toEqual([["TODO"], []]);
});

test("sends again when the words change", async () => {
  await sender.opened(file("// TODO\n// NOTE"));
  words = { NOTE: "green" };
  await sender.settingsChanged();
  expect(names()).toEqual([["TODO"], ["NOTE"]]);
});

test("a file that was closed gets nothing any more", async () => {
  await sender.opened(file("// TODO"));
  sender.changed(file("// TODO again", 2));
  sender.closed(uri);
  await vi.advanceTimersByTimeAsync(300);
  await sender.settingsChanged();
  expect(sent).toHaveLength(1);
});

test("an answer about an older text is dropped", async () => {
  let answer = (_: { words: Words }) => {};
  const slow = new TodoSender((params) => sent.push(params), () => new Promise((done) => { answer = done; }));
  const opening = slow.opened(file("// TODO"));
  slow.changed(file("// FIX", 2));
  answer({ words });
  await opening;
  expect(sent).toEqual([]);
  slow.dispose();
});

test("skips a file over 1 MB", async () => {
  await sender.opened(file(`// TODO\n${"x".repeat(2 ** 20)}`));
  expect(sent).toEqual([]);
});

test("over the wire, with the words of the editor's settings", async () => {
  vi.useRealTimers();
  const p = pair();
  let setting = { NOTE: "green" } as Words;
  p.client.onRequest("workspace/configuration", ({ items }: { items: { section: string; scopeUri: string }[] }) =>
    items.map((i) => (i.section === "kiwame" && i.scopeUri === uri ? { todoBadges: { words: setting } } : null)));
  await p.start({ knows: ["todos"] }, { workspace: { configuration: true } });
  await p.client.sendNotification("textDocument/didOpen", { textDocument: { uri, languageId: "typescript", version: 1, text: "// NOTE\n// ASK" } });
  await expect.poll(() => p.sent.length).toBe(1);
  setting = { ASK: "ink" };
  await p.client.sendNotification("workspace/didChangeConfiguration", { settings: null });
  await expect.poll(() => p.sent.length).toBe(2);
  expect(p.sent.map((s) => (s.params as TodosParams).todos.map((t) => t.name))).toEqual([["NOTE"], ["ASK"]]);
  p.end();
});

test("an editor without settings of ours gets TODO and FIX", async () => {
  vi.useRealTimers();
  const p = pair();
  await p.start({ knows: ["todos"] });
  await p.client.sendNotification("textDocument/didOpen", { textDocument: { uri, languageId: "typescript", version: 1, text: "// TODO\n// FIX" } });
  await expect.poll(() => p.sent.length).toBe(1);
  await new Promise((done) => setTimeout(done, 350));
  expect(p.sent).toHaveLength(1); // opening counts once
  expect((p.sent[0]?.params as TodosParams).todos.map((t) => t.name)).toEqual(["TODO", "FIX"]);
  p.end();
});
