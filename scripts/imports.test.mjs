import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { problems } from "./imports.mjs";

let root;
const put = (name, text) => {
  mkdirSync(dirname(join(root, name)), { recursive: true });
  writeFileSync(join(root, name), text);
};
beforeEach(() => { root = mkdtempSync(join(tmpdir(), "imports-")); });
afterEach(() => rmSync(root, { recursive: true }));

test("the checker can't import vscode, and the extension can", () => {
  put("packages/checker/src/a.ts", 'import { x } from "./b.ts";\nimport type { Uri } from "vscode";\n');
  put("packages/vscode/src/a.ts", 'import { window } from "vscode";\n');
  expect(problems(root)).toEqual(["packages/checker/src/a.ts:2: the checker can't import vscode"]);
});

test("a package whose name starts with vscode is fine", () => {
  put("packages/checker/src/a.ts", 'import { createConnection } from "vscode-languageserver/node";\n');
  expect(problems(root)).toEqual([]);
});

test("a color typed by hand is found, unless a script wrote the file", () => {
  put("packages/vscode/src/a.ts", 'const yellow = "#fdb022";\n');
  put("packages/vscode/webview/b.css", "a{color:rgb(1 2 3)}\n");
  put("packages/vscode/src/palette.ts", '// Written by scripts/palette.mjs\nexport const yellow = "#fdb022";\n');
  expect(problems(root).sort()).toEqual([
    "packages/vscode/src/a.ts:1: a color typed by hand; take it from the design system",
    "packages/vscode/webview/b.css:1: a color typed by hand; take it from the design system",
  ]);
});
