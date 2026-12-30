// Bundles the two programs of the extension into packages/vscode/dist:
//   extension.js  runs inside VS Code
//   checker.js    the separate program that holds every rule
// and copies its icon there from the design system.
//
//   node scripts/build.mjs          both programs, minified
//   node scripts/build.mjs --tests  the same, unminified, and the tests that run inside VS Code
import { build } from "esbuild";
import { copyFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const vscode = join(root, "packages/vscode");
const { resolve } = createRequire(import.meta.url);
const tests = process.argv.includes("--tests");

const program = (entry, out, external = []) => build({
  absWorkingDir: root, entryPoints: [entry], outfile: out, external,
  bundle: true, platform: "node", target: "node20", format: "cjs", conditions: ["node"], mainFields: ["module", "main"],
  minify: !tests, sourcemap: tests && "inline", legalComments: "none", logLevel: "warning",
});

await Promise.all([
  program("packages/vscode/src/extension.ts", "packages/vscode/dist/extension.js", ["vscode"]),
  program("packages/checker/src/main.ts", "packages/vscode/dist/checker.js"),
  ...(tests ? readdirSync(join(vscode, "test/suite")).filter((f) => f.endsWith(".ts"))
    .map((f) => program(`packages/vscode/test/suite/${f}`, `packages/vscode/out/suite/${f.replace(/\.ts$/, ".js")}`, ["vscode", "mocha"])) : []),
]);
for (const f of ["LICENSE", "README.md"]) copyFileSync(join(root, f), join(vscode, f));
copyFileSync(resolve("@vaporsoft-dev/design-system/vscode/kiwame.png"), join(vscode, "dist/icon.png"));
