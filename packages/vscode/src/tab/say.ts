import { commands, window } from "vscode";

/** Does something with Git, and says so when it fails. */
export async function withGit(what: string, work: () => Promise<unknown>): Promise<void> {
  try {
    await work();
  } catch (error) {
    const { stderr, message } = error as { stderr?: string; message?: string };
    const why = (stderr || message || "").split("\n").map((l) => l.replace(/^(error|fatal|hint): /, "").trim()).find(Boolean);
    const open = "Show Git’s output";
    if (await window.showErrorMessage(`Git couldn’t ${what}.${why ? ` ${why}` : ""}`, open) === open) await commands.executeCommand("git.showOutput");
  }
}
