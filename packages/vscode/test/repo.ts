import { execFileSync } from "node:child_process";
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { commands, extensions, Uri, workspace } from "vscode";
import type { GitExtension } from "../src/git.d.ts";

const inTheWorkspace = workspace.workspaceFolders?.[0]?.uri.fsPath ?? "";

/** A repo in the open folder, because Git opens no other, with one outside of it as its remote. */
export class TestRepo {
  readonly home = realpathSync.native(mkdtempSync(join(tmpdir(), "kiwame-")));
  readonly root = join(mkdtempSync(join(inTheWorkspace, "repo-")), "work");
  readonly remote = join(this.home, "remote.git");

  constructor() {
    this.git(["init", "--quiet", "--bare", "--initial-branch=main", this.remote], this.home);
    this.git(["init", "--quiet", "--initial-branch=main", this.root], this.home);
    for (const [name, value] of [["user.name", "Test"], ["user.email", "test@example.com"], ["commit.gpgsign", "false"], ["core.autocrlf", "false"]] as const) this.git(["config", name, value]);
    this.git(["remote", "add", "origin", this.remote]);
    this.write("read me.md", "one\n");
    this.git(["add", "."]);
    this.git(["commit", "--quiet", "-m", "first"]);
  }

  git(args: string[], cwd = this.root): string {
    return execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
  }

  file(name: string): Uri {
    return Uri.file(join(this.root, name));
  }

  write(name: string, text: string): void {
    writeFileSync(join(this.root, name), text);
  }

  /** Opens it in VS Code's Git. */
  async open(): Promise<void> {
    const git = extensions.getExtension<GitExtension>("vscode.git");
    if (!git) throw new Error("VS Code has no Git");
    await (await git.activate()).getAPI(1).openRepository(Uri.file(this.root));
  }

  async remove(): Promise<void> {
    await commands.executeCommand("git.close", Uri.file(this.root));
    for (const folder of [this.home, dirname(this.root)]) {
      try {
        rmSync(folder, { recursive: true, force: true, maxRetries: 5 });
      } catch {
        // Windows holds a folder that VS Code still watches. The machine is thrown away afterwards.
      }
    }
  }
}
