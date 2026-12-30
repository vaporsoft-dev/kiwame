import { randomBytes } from "node:crypto";

/** The styles of a panel, in the order they load. scripts/build.mjs copies them into dist/media. */
const STYLES = ["tokens/tokens.css", "css/parts/core.min.css", "css/parts/button.min.css", "css/parts/button-group.min.css", "css/parts/text-field.min.css", "vscode.css", "panel.css"];

/** A page that loads nothing from the web and runs one script of ours. `at` gives the address of a file in dist, and `source` is where such files come from. */
export function page(at: (file: string) => string, source: string, script: string, nonce = randomBytes(16).toString("base64")): string {
  const policy = `default-src 'none'; style-src ${source}; font-src ${source}; script-src 'nonce-${nonce}'`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${policy}">
${STYLES.map((s) => `<link rel="stylesheet" href="${at(`media/${s}`)}">`).join("\n")}
</head>
<body><script nonce="${nonce}" src="${at(script)}"></script></body>
</html>`;
}
