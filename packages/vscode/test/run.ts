// Starts a real VS Code and runs test/suite in it. VSCODE_VERSION picks the version, "stable" without it.
import { cpSync, mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runTests } from "@vscode/test-electron";

const here = join(import.meta.dirname, "..");
const home = realpathSync.native(mkdtempSync(join(tmpdir(), "vs-"))); // short, because a socket's path has a limit
// A copy, so that the tests can write in it and the folder lies in no repo.
const folder = join(home, "folder");
cpSync(join(here, "test/folder"), folder, { recursive: true });
try {
  await runTests({
    version: process.env.VSCODE_VERSION ?? "stable",
    extensionDevelopmentPath: [here, join(here, "test/themes")],
    extensionTestsPath: join(here, "out/suite/index.js"),
    extensionTestsEnv: { SHOTS: join(here, "../../shots") },
    launchArgs: [folder, "--user-data-dir", join(home, "data"), "--extensions-dir", join(home, "extensions"),
      "--disable-workspace-trust", "--skip-welcome", "--skip-release-notes", "--window-size=1440,900"],
  });
} finally {
  rmSync(home, { recursive: true, force: true, maxRetries: 5 });
}
