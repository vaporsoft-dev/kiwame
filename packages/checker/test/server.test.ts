import { afterEach, beforeEach, expect, test } from "vitest";
import { type Pair, pair } from "./pair.ts";

let p: Pair;
beforeEach(() => { p = pair(); });
afterEach(() => p.end());

const open = (text: string) => p.client.sendNotification("textDocument/didOpen", {
  textDocument: { uri: "file:///a.ts", languageId: "typescript", version: 1, text },
});

test('starts and names itself "Kiwame"', async () => {
  const { serverInfo, capabilities } = await p.start();
  expect(serverInfo?.name).toBe("Kiwame");
  expect(capabilities.textDocumentSync).toMatchObject({ openClose: true, change: 1 });
});

test("sends none of our messages to an editor that didn't list them", async () => {
  await p.start();
  await open("// TODO: later");
  await p.client.sendRequest("shutdown");
  expect(p.sent).toEqual([]);
});

test("ends when asked to", async () => {
  await p.start();
  expect(await p.client.sendRequest("shutdown")).toBeNull();
  await p.client.sendNotification("exit");
  await expect.poll(() => p.exit.code).toBe(0);
});
