import { beforeEach, expect, test, vi } from "vitest";
import { CheckerSwitch } from "../src/checker.ts";
import { type Module, ModuleHost, type ModuleTools } from "../src/modules/host.ts";

const later = () => new Promise((done) => setTimeout(done));
const switches: Record<string, boolean> = {};
const isOn = (name: string) => switches[name] ?? false;

let log: string[];
let use: ModuleTools;
beforeEach(() => {
  log = [];
  switches.a = switches.b = true;
  use = {
    checker: new CheckerSwitch(async () => ({ client: {} as never, stop: async () => {} })),
    context: {} as never,
    log: { error: (text: string, error: Error) => log.push(`${text} ${error.message}`) } as never,
  };
});

const module = (id: string): Module => ({
  id, switch: id,
  start: vi.fn(async () => {
    log.push(`${id} starts`);
    await later();
    return { dispose: () => log.push(`${id} stops`) };
  }),
});
const withChecker = (id: string): Module => ({
  id, switch: id,
  async start({ checker }) {
    const { release } = await checker.use();
    return { dispose: release };
  },
});

test("starts only what is on", async () => {
  switches.b = false;
  const host = new ModuleHost([module("a"), module("b")], use, isOn);
  await host.update();
  expect(log).toEqual(["a starts"]);
  expect([host.running("a"), host.running("b")]).toEqual([true, false]);
});

test("a change of something else starts nothing twice", async () => {
  const host = new ModuleHost([module("a")], use, isOn);
  await host.update();
  await host.update();
  expect(log).toEqual(["a starts"]);
});

test("off disposes once", async () => {
  const host = new ModuleHost([module("a")], use, isOn);
  await host.update();
  switches.a = false;
  await Promise.all([host.update(), host.update()]);
  expect(log).toEqual(["a starts", "a stops"]);
  expect(host.running("a")).toBe(false);
});

test("off and on again while starting ends on, with one start left", async () => {
  const host = new ModuleHost([module("a")], use, isOn);
  const updates = [host.update()];
  switches.a = false;
  updates.push(host.update());
  await Promise.resolve();
  switches.a = true;
  updates.push(host.update());
  await Promise.all(updates);
  expect(host.running("a")).toBe(true);
  const left = log.filter((l) => l === "a starts").length - log.filter((l) => l === "a stops").length;
  expect(left).toBe(1);
});

test("on and off again while starting ends off", async () => {
  const host = new ModuleHost([module("a")], use, isOn);
  const started = host.update();
  await Promise.resolve();
  switches.a = false;
  await Promise.all([started, host.update()]);
  expect(log).toEqual(["a starts", "a stops"]);
  expect(host.running("a")).toBe(false);
});

test("a module that fails to start doesn't stop the other, and its error is logged", async () => {
  const broken: Module = { id: "a", switch: "a", start: async () => { throw new Error("no room"); } };
  const host = new ModuleHost([broken, module("b")], use, isOn);
  await host.update();
  expect(log).toContain('The module "a" didn\'t start. no room');
  expect([host.running("a"), host.running("b")]).toEqual([false, true]);
});

test("with both off the checker isn't running", async () => {
  const host = new ModuleHost([withChecker("a"), withChecker("b")], use, isOn);
  await host.update();
  expect(use.checker.running).toBe(true);
  switches.a = false;
  await host.update();
  expect(use.checker.running).toBe(true);
  switches.b = false;
  await host.update();
  expect(use.checker.running).toBe(false);
});

test("closing stops what runs", async () => {
  const host = new ModuleHost([module("a")], use, isOn);
  await host.update();
  host.dispose();
  await host.update();
  expect(log).toEqual(["a starts", "a stops"]);
});
