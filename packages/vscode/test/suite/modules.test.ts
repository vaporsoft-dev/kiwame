import * as assert from "node:assert/strict";
import { CheckerSwitch } from "../../src/checker.ts";
import { follow } from "../../src/extension.ts";
import type { Module, ModuleTools } from "../../src/modules/host.ts";
import { extension, resetSettings, set, until } from "../help.ts";

suite("modules", () => {
  test("the extension starts by itself, with the badges on", async () => {
    const kiwame = await extension();
    assert.equal(kiwame.running("badges"), true);
    assert.equal(kiwame.checkerRuns(), true);
  });

  test("a switch in the settings starts and stops a module in the same window", async () => {
    // A made-up module, on a switch that VS Code itself has and that is off at first.
    const name = "editor.formatOnPaste";
    const log: string[] = [];
    const module: Module = {
      id: "made-up", switch: name,
      start: async () => { log.push("start"); return { dispose: () => log.push("stop") }; },
    };
    const use = { checker: new CheckerSwitch(async () => assert.fail("nobody needs it")), log: { error: assert.fail } } as unknown as ModuleTools;
    const following = follow([module], use);
    try {
      await following.ready;
      assert.deepEqual(log, []);
      await set(name, true);
      await until("start", () => following.host.running("made-up"));
      await set(name, false);
      await until("stop", () => !following.host.running("made-up"));
      await set(name, true);
      await until("second start", () => following.host.running("made-up"));
      assert.deepEqual(log, ["start", "stop", "start"]);
    } finally {
      following.dispose();
      await resetSettings();
    }
  });
});
