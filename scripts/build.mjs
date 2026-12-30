// Bundles the programs of the extension into packages/vscode/dist:
//   extension.js  runs inside VS Code
//   checker.js    the separate program that holds every rule
//   commit.js     the page of the Commit panel
// and copies the icons, and the styles and fonts of the panels, there from the design system.
//
//   node scripts/build.mjs          minified
//   node scripts/build.mjs --tests  unminified, with the tests that run inside VS Code
import { build } from "esbuild";
import { copyFileSync, mkdirSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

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
  build({
    absWorkingDir: root, entryPoints: ["packages/vscode/webview/commitPage.ts"], outfile: "packages/vscode/dist/commit.js",
    bundle: true, platform: "browser", target: "chrome132", format: "iife", loader: { ".svg": "text" }, minify: !tests, legalComments: "none", logLevel: "warning",
  }),
  ...(tests ? readdirSync(join(vscode, "test/suite")).filter((f) => f.endsWith(".ts"))
    .map((f) => program(`packages/vscode/test/suite/${f}`, `packages/vscode/out/suite/${f.replace(/\.ts$/, ".js")}`, ["vscode", "mocha"])) : []),
]);
for (const f of ["LICENSE", "README.md"]) copyFileSync(join(root, f), join(vscode, f));

const copy = (from, to) => {
  const target = join(vscode, "dist", to);
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(from, target);
};
const fromDesignSystem = (file, to) => copy(resolve(`@vaporsoft-dev/design-system/${file}`), to);
fromDesignSystem("vscode/kiwame.png", "icon.png");
fromDesignSystem("vscode/kiwame.svg", "tab.svg");
fromDesignSystem("vscode/vscode.css", "media/vscode.css");
copy(join(vscode, "webview/panel.css"), "media/panel.css");
// The styles name their fonts by where they stand, so the folders stay as they are there.
for (const file of [
  "tokens/tokens.css",
  ...["core", "button", "button-group", "text-field"].map((part) => `css/parts/${part}.min.css`),
  ...["Inter-Regular", "Inter-Medium", "Inter-SemiBold", "JetBrainsMono-Medium", "SpaceGrotesk-SemiBold"].map((font) => `fonts/${font}.woff2`),
  ...["Inter", "JetBrainsMono", "SpaceGrotesk"].map((font) => `fonts/${font}-OFL.txt`),
]) fromDesignSystem(file, `media/${file}`);
