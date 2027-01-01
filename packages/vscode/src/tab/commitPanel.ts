import { commands, type Uri, window, workspace } from "vscode";
import { Panel } from "../panel.ts";
import { count, mainButton } from "./button.ts";
import { type Action, isSaid, type Said, type Shown, shown } from "./commitMessages.ts";
import type { GitSource } from "./git.ts";
import { withGit } from "./say.ts";

const settings = () => workspace.getConfiguration("kiwame.commit");

/** The branch, the message and the main button. */
export class CommitPanel extends Panel<Shown, Said> {
  #git: GitSource;
  #typed = 0;
  #busy = false;

  constructor(extension: Uri, git: GitSource) {
    super(extension, "commit.js");
    this.#git = git;
  }

  /** Shows the repo as it is now. */
  refresh(): void {
    const { view, state } = this.#git;
    this.show(shown(view, state, this.#button(), this.#typed, this.#busy));
  }

  protected accepts(message: unknown): message is Said {
    return isSaid(message);
  }

  protected override ready(): void {
    this.#typed = 0;
    super.ready();
    this.refresh();
  }

  protected said(message: Said): void {
    if ("do" in message) return void this.#do(message.do);
    this.#typed = message.n;
    this.#git.setMessage(message.message);
  }

  #button() {
    return mainButton(this.#git.view, this.#git.state, settings().get("mainButton", "commit"));
  }

  async #do(action: Action): Promise<void> {
    const root = this.#git.view?.root;
    switch (action) {
      case "look": return this.refresh();
      case "settings": return void commands.executeCommand("workbench.action.openSettings", "@ext:vaporsoft.kiwame");
      case "branch": return void commands.executeCommand("git.checkout", root);
      case "pull": return this.#work("pull", () => this.#git.pull());
      case "push": return this.#work("push", () => this.#git.push());
      case "more": return this.#more();
      case "main": return this.#main();
    }
  }

  async #main(): Promise<void> {
    const { does, text } = this.#button();
    switch (does) {
      case "commit": return this.commit(text.startsWith("Commit and push"));
      case "push": return this.#work("push", () => this.#git.push());
      case "init": return this.#work("make a repo", () => this.#git.init());
      case "sourceControl": return void commands.executeCommand("workbench.view.scm");
      case "openAbove": return void commands.executeCommand("git.openRepositoriesInParentFolders");
      case "openFolder": return void commands.executeCommand("vscode.openFolder");
      case "gitSetting": return void commands.executeCommand("workbench.action.openSettings", "git.enabled");
      case "trust": return void commands.executeCommand("workbench.trust.manage");
    }
  }

  async #more(): Promise<void> {
    const commit = { label: "$(check) Commit" }, both = { label: "$(repo-push) Commit and push" };
    const sourceControl = { label: "$(source-control) Open Source Control", description: "amend, stash, history" };
    const picked = await window.showQuickPick([commit, both, sourceControl], { title: "Commit" });
    if (picked === sourceControl) await commands.executeCommand("workbench.view.scm");
    else if (picked) await this.commit(picked === both);
  }

  async commit(push: boolean): Promise<void> {
    const view = this.#git.view;
    if (!view) return;
    if (!view.message.trim()) {
      await commands.executeCommand("kiwame.commit.focus");
      return this.tell({ write: true });
    }
    const files = view.notStaged.length;
    if (!view.staged.length && files && settings().get("whenNothingIsStaged") === "ask") {
      const yes = "Commit all";
      const answer = await window.showInformationMessage("Nothing is staged.", { modal: true, detail: `Commit all ${count(files, "changed file")}?` }, yes);
      if (answer !== yes) return;
    }
    await this.#work(push ? "commit and push" : "commit", () => this.#git.commit({ push }));
  }

  async #work(what: string, work: () => Promise<unknown>): Promise<void> {
    if (this.#busy) return;
    this.#busy = true;
    this.refresh();
    // The panel is free again before a message about a failure waits for an answer.
    await withGit(what, () => work().finally(() => { this.#busy = false; this.refresh(); }));
  }
}
