import { execFile } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";

/** Saves a picture of the screen as shots/<name>.png. Only on Linux in CI, elsewhere it does nothing. */
export async function shot(name: string): Promise<void> {
  const folder = process.env.SHOTS;
  if (!process.env.CI || process.platform !== "linux" || !folder) return;
  await new Promise((done) => setTimeout(done, 800)); // the last change has to be on the screen
  await mkdir(folder, { recursive: true });
  await promisify(execFile)("import", ["-window", "root", join(folder, `${name}.png`)]);
}
