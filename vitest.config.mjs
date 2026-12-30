import { defineConfig } from "vitest/config";

// The tests in packages/vscode/test/suite run inside VS Code: npm run test:vscode.
export default defineConfig({ test: { include: ["packages/*/test/*.test.ts", "scripts/*.test.mjs"] } });
