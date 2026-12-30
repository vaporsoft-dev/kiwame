import { readdirSync } from "node:fs";
import { join } from "node:path";
import Mocha from "mocha";

/** VS Code calls this. It runs every test file beside it. */
export function run(): Promise<void> {
  const mocha = new Mocha({ ui: "tdd", color: true, timeout: 30_000 });
  for (const f of readdirSync(__dirname).filter((f) => f.endsWith(".test.js"))) mocha.addFile(join(__dirname, f));
  return new Promise((done, fail) => mocha.run((failures) => (failures ? fail(new Error(`${failures} failed`)) : done())));
}
