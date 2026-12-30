// Holds the source to two rules:
//   - the checker imports nothing from VS Code, so that another editor can run it
//   - no color is typed by hand; they come from the design system, in files written by a script
import { readFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const SOURCE = /\.(ts|mjs|js|css|html)$/;
const IMPORTS_VSCODE = /(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)["']vscode["']/;
const COLOR = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b|\b(?:rgb|hsl)a?\(/;
const GENERATED = /^\/[/*] Written by scripts\//;

/** What breaks a rule below `root`, one line each. */
export function problems(root) {
  const found = [];
  const files = readdirSync(join(root, "packages"), { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && SOURCE.test(f.name)).map((f) => join(f.parentPath, f.name));
  for (const file of files) {
    const name = relative(root, file).split(sep).join("/");
    if (!/^packages\/[^/]+\/(src|webview)\//.test(name)) continue;
    const text = readFileSync(file, "utf8");
    text.split("\n").forEach((line, i) => {
      if (name.startsWith("packages/checker/") && IMPORTS_VSCODE.test(line)) found.push(`${name}:${i + 1}: the checker can't import vscode`);
      if (!GENERATED.test(text) && COLOR.test(line)) found.push(`${name}:${i + 1}: a color typed by hand; take it from the design system`);
    });
  }
  return found;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const found = problems(join(import.meta.dirname, ".."));
  if (found.length) {
    console.error(found.join("\n"));
    process.exit(1);
  }
  console.log("Imports and colors are in order.");
}
