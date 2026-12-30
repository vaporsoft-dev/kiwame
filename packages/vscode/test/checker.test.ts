import { expect, test, vi } from "vitest";
import { type CheckerClient, CheckerSwitch } from "../src/checker.ts";

const later = () => new Promise((done) => setTimeout(done));

function setUp() {
  const log: string[] = [];
  let n = 0;
  const start = vi.fn(async () => {
    const id = ++n;
    log.push(`start ${id}`);
    await later();
    return { client: { id } as unknown as CheckerClient, stop: async () => { await later(); log.push(`stop ${id}`); } };
  });
  return { log, start, checker: new CheckerSwitch(start) };
}

test("starts with the first and stops with the last", async () => {
  const { log, checker } = setUp();
  const [a, b] = await Promise.all([checker.use(), checker.use()]);
  expect(a.client).toBe(b.client);
  a.release();
  await later();
  expect(checker.running).toBe(true);
  b.release();
  expect(checker.running).toBe(false);
  await expect.poll(() => log).toEqual(["start 1", "stop 1"]);
});

test("letting go twice counts once", async () => {
  const { checker } = setUp();
  const a = await checker.use();
  await checker.use();
  a.release();
  a.release();
  expect(checker.running).toBe(true);
});

test("a new checker waits until the last one has gone", async () => {
  const { log, checker } = setUp();
  (await checker.use()).release();
  await checker.use();
  expect(log).toEqual(["start 1", "stop 1", "start 2"]);
});

test("a start that fails can be tried again", async () => {
  const { start, checker } = setUp();
  start.mockRejectedValueOnce(new Error("no"));
  await expect(checker.use()).rejects.toThrow("no");
  expect(checker.running).toBe(false);
  const again = await checker.use();
  again.release();
  expect(checker.running).toBe(false);
});
