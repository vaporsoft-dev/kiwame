import { readFileSync } from "node:fs";
import { defineConfig } from "vitest/config";

// The tests in packages/vscode/test/suite run inside VS Code: npm run test:vscode.
export default defineConfig({
  // A drawing is text in the panels, as scripts/build.mjs bundles it.
  plugins: [{ name: "svg as text", enforce: "pre", load: (id) => (id.endsWith(".svg") ? `export default ${JSON.stringify(readFileSync(id, "utf8"))}` : undefined) }],
  test: { include: ["packages/*/test/*.test.ts", "scripts/*.test.mjs"] },
});
