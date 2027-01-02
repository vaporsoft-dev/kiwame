// Writes packages/vscode/src/modules/badges/palette.ts: the colors and numbers of a badge, from the design system.
//
//   node scripts/palette.mjs          writes the file
//   node scripts/palette.mjs --check  stops when the file is out of date
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const { resolve } = createRequire(import.meta.url);
const read = (file) => JSON.parse(readFileSync(resolve(`@vaporsoft-dev/design-system/${file}`), "utf8"));

const { version } = read("package.json");
const badge = read("vscode/editor-badge.json");
const tokens = new Map(read("tokens.json").color.tokens.map((t) => [t.name, t.value]));
const color = (name) => {
  const value = tokens.get(name);
  if (!value) throw new Error(`The design system has no color "${name}"`);
  return `{ dark: "${value.dark}", light: "${value.light}" }`;
};

const text = `// Written by scripts/palette.mjs from @vaporsoft-dev/design-system ${version}. Do not edit.

/** The colors that a word can have by name. */
export const palette = {
${Object.entries(badge.colors).map(([name, token]) => `  ${name}: ${color(token)},`).join("\n")}
};

/** What a color is mixed with, and what stands on a filled badge. */
export const ink = ${color("code-ink")};
export const ground = ${color("theme-ground")};

/** Shares from 0 to 1, and sizes in pixels. */
export const numbers = {
  inside: { dark: ${badge.inside.dark}, light: ${badge.inside.light} },
  inkInText: { dark: ${badge.inkInText.dark}, light: ${badge.inkInText.light} },
  space: ${badge.space},
  corners: { square: ${badge.corners.square}, soft: ${badge.corners.soft} },
};
`;

const file = join(import.meta.dirname, "../packages/vscode/src/modules/badges/palette.ts");
if (!process.argv.includes("--check")) writeFileSync(file, text);
else if (readFileSync(file, "utf8") !== text) {
  console.error("palette.ts is out of date: run npm run palette and commit");
  process.exit(1);
}
console.log(`Badge colors: ${Object.keys(badge.colors).length}, from the design system ${version}.`);
