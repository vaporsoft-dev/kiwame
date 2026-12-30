import * as assert from "node:assert/strict";
import { ConfigurationTarget, extensions, workspace } from "vscode";
import { CheckerSwitch } from "../../src/checker.ts";
import { follow } from "../../src/extension.ts";
import type { Module, ModuleTools } from "../../src/modules/host.ts";
import { shot } from "../shot.ts";

const until = async (what: string, is: () => boolean) => {
  for (let i = 0; !is(); i++) {
    assert.ok(i < 100, `waited too long: ${what}`);
    await new Promise((done) => setTimeout(done, 50));
  }
};

suite("modules", () => {
  test("the extension starts by itself", async () => {
    const extension = extensions.getExtension("vaporsoft.kiwame");
    assert.ok(extension);
    await until("activation", () => extension.isActive);
    await shot("started");
  });

  test("a switch in the settings starts and stops a module in the same window", async () => {
    // A made-up module, on a switch that VS Code itself has and that is off at first.
    const name = "editor.formatOnPaste";
    const change = (on?: boolean) => workspace.getConfiguration().update(name, on, ConfigurationTarget.Global);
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
      await change(true);
      await until("start", () => following.host.running("made-up"));
      await change(false);
      await until("stop", () => !following.host.running("made-up"));
      await change(true);
      await until("second start", () => following.host.running("made-up"));
      assert.deepEqual(log, ["start", "stop", "start"]);
    } finally {
      following.dispose();
      await change(undefined);
    }
  });
});
