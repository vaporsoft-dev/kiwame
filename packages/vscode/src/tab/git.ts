import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { type Disposable, EventEmitter, extensions, type Uri, workspace } from "vscode";
import type { API, Change, GitExtension, Repository } from "../git.d.ts";
import type { RepoState, RepoView } from "./button.ts";

const paths = (files: Uri[]): string[] => files.map((f) => f.fsPath);
const onDisk = () => (workspace.workspaceFolders ?? []).filter((f) => f.uri.scheme === "file");

/** Reads and changes the repo through VS Code's own Git, so Source Control always shows the same. */
export class GitSource implements Disposable {
  #changed = new EventEmitter<void>();
  readonly onChange = this.#changed.event;
  #git: API | undefined;
  #repo: Repository | undefined;
  #off = false;
  /** Whether the open folder lies inside a repo that VS Code hasn't opened. */
  #above = false;
  #unpushed = { commit: "", count: 0 };
  #lasting: Disposable[] = [this.#changed];
  #ofGit: Disposable[] = [];
  #ofApi: Disposable[] = [];
  #ofRepo: Disposable[] = [];

  /** Starts to follow Git. In a folder that isn't trusted VS Code has no Git, so this waits until it is trusted. */
  start(): void {
    this.#lasting.push(
      workspace.onDidGrantWorkspaceTrust(() => this.#connect()),
      workspace.onDidChangeWorkspaceFolders(() => this.#choose()),
      extensions.onDidChange(() => { if (!this.#ofGit.length) void this.#connect(); }),
    );
    void this.#connect();
  }

  dispose(): void {
    for (const d of [...this.#ofRepo, ...this.#ofApi, ...this.#ofGit, ...this.#lasting]) d.dispose();
  }

  get state(): RepoState {
    if (!onDisk().length) return "noFolder";
    if (!workspace.isTrusted) return "notTrusted";
    if (this.#off) return "gitOff";
    if (this.#git?.state !== "initialized") return "starting";
    return this.#repo ? "ok" : this.#above ? "repoAbove" : "noRepo";
  }

  get view(): RepoView | undefined {
    if (this.state !== "ok" || !this.#repo) return undefined;
    const { rootUri, inputBox, state } = this.#repo;
    const { HEAD, remotes, indexChanges, workingTreeChanges, untrackedChanges, mergeChanges } = state;
    return {
      root: rootUri,
      name: rootUri.path.split("/").at(-1) ?? "",
      branch: HEAD?.name,
      commit: HEAD?.commit,
      upstream: Boolean(HEAD?.upstream),
      remote: remotes.length > 0,
      ahead: HEAD?.upstream ? HEAD.ahead ?? 0 : this.#unpushed.count,
      behind: HEAD?.behind ?? 0,
      message: inputBox.value,
      staged: [...indexChanges],
      notStaged: [...workingTreeChanges, ...untrackedChanges],
      conflicts: [...mergeChanges],
    };
  }

  setMessage(text: string): void {
    if (this.#repo) this.#repo.inputBox.value = text;
  }

  /** Commits what is staged, or every changed file when nothing is, new ones included. */
  async commit({ push }: { push: boolean }): Promise<void> {
    const repo = this.#open();
    // With "hidden", Source Control doesn't show new files, so they stay out of the commit as well.
    const hidden = workspace.getConfiguration("git", repo.rootUri).get("untrackedChanges") === "hidden";
    await repo.commit(repo.inputBox.value, repo.state.indexChanges.length ? {} : { all: hidden ? "tracked" : true });
    if (push) await this.push();
  }

  async push(): Promise<void> {
    const repo = this.#open();
    const { HEAD, remotes } = repo.state;
    if (!HEAD?.name) return;
    if (HEAD.upstream) return repo.push(HEAD.upstream.remote, `${HEAD.name}:${HEAD.upstream.name}`);
    const remote = remotes.find((r) => r.name === "origin") ?? remotes[0];
    if (remote) await repo.push(remote.name, HEAD.name, true);
  }

  async pull(): Promise<void> {
    await this.#open().pull();
  }

  async stage(files: Uri[]): Promise<void> {
    await this.#open().add(paths(files));
  }

  async unstage(files: Uri[]): Promise<void> {
    await this.#open().revert(paths(files));
  }

  /** Puts files back as they were, and moves new ones to the trash. Ask first. */
  async discard(files: Uri[]): Promise<void> {
    await this.#open().clean(paths(files));
  }

  async init(): Promise<void> {
    const folder = onDisk()[0];
    if (folder) await this.#git?.init(folder.uri);
  }

  /** Two addresses to compare: the file before the change and after it. */
  sides(change: Change, staged: boolean): [Uri, Uri] {
    const git = this.#git;
    if (!git) throw new Error("Git isn't ready");
    return staged
      ? [git.toGitUri(change.originalUri, "HEAD"), git.toGitUri(change.uri, "")]
      : [git.toGitUri(change.originalUri, "~"), change.uri];
  }

  #open(): Repository {
    if (!this.#repo) throw new Error("No repo is open");
    return this.#repo;
  }

  async #connect(): Promise<void> {
    if (this.#ofGit.length || !workspace.isTrusted) return this.#changed.fire();
    const found = extensions.getExtension<GitExtension>("vscode.git");
    this.#off = !found;
    if (!found) return this.#changed.fire();
    const git = await found.activate();
    if (this.#ofGit.length) return;
    const follow = () => {
      for (const d of this.#ofApi.splice(0)) d.dispose();
      this.#off = !git.enabled;
      this.#git = git.enabled ? git.getAPI(1) : undefined;
      const choose = () => this.#choose();
      if (this.#git) this.#ofApi.push(this.#git.onDidChangeState(choose), this.#git.onDidOpenRepository(choose), this.#git.onDidCloseRepository(choose));
      choose();
    };
    this.#ofGit.push(git.onDidChangeEnablement(follow));
    follow();
  }

  /** Follows the repo that is picked in Source Control, or else the first one. */
  #choose(): void {
    for (const d of this.#ofRepo.splice(0)) d.dispose();
    const all = this.#git?.repositories ?? [];
    this.#repo = all.find((r) => r.ui.selected) ?? all[0];
    this.#ofRepo.push(...all.map((r) => r.ui.onDidChange(() => this.#choose())));
    if (this.#repo) this.#ofRepo.push(this.#repo.state.onDidChange(() => this.#look()));
    else void this.#lookAbove();
    this.#look();
  }

  async #lookAbove(): Promise<void> {
    const folder = onDisk()[0];
    const above = Boolean(folder && this.#git && await this.#run(["rev-parse", "--show-toplevel"], folder.uri));
    if (above === this.#above) return;
    this.#above = above;
    this.#changed.fire();
  }

  /** What Git answers, or nothing when it fails. */
  async #run(args: string[], folder: Uri): Promise<string> {
    if (!this.#git) return "";
    return promisify(execFile)(this.#git.git.path, args, { cwd: folder.fsPath }).then(({ stdout }) => stdout.trim(), () => "");
  }

  #look(): void {
    this.#changed.fire();
    void this.#countUnpushed();
  }

  /** A branch that follows no other has no count from Git, so its commits that no remote has are counted here. */
  async #countUnpushed(): Promise<void> {
    const repo = this.#repo, HEAD = repo?.state.HEAD;
    const commit = HEAD?.name && HEAD.commit && !HEAD.upstream && repo?.state.remotes.length ? HEAD.commit : "";
    if (!repo || !this.#git || commit === this.#unpushed.commit) return;
    this.#unpushed = { commit, count: 0 };
    if (!commit) return;
    const count = await this.#run(["rev-list", "--count", commit, "--not", "--remotes"], repo.rootUri);
    if (this.#unpushed.commit !== commit) return;
    this.#unpushed.count = Number(count);
    this.#changed.fire();
  }
}
