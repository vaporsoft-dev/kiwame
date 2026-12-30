import { commands, type Disposable, EventEmitter, ThemeIcon, type TreeDataProvider, TreeItem, TreeItemCollapsibleState, type TreeView, Uri, window, workspace } from "vscode";
import { count, type RepoView } from "./button.ts";
import type { GitSource } from "./git.ts";
import { changeRows, type FileRow, filesOf, type GroupRow, type Row, Status } from "./rows.ts";
import { withGit } from "./say.ts";

/** The changed files, in VS Code's own list. */
export class ChangesList implements TreeDataProvider<Row>, Disposable {
  #git: GitSource;
  #changed = new EventEmitter<void>();
  readonly onDidChangeTreeData = this.#changed.event;
  #groups: GroupRow[] = [];
  #view: TreeView<Row>;
  #commands: Disposable[];

  constructor(git: GitSource) {
    this.#git = git;
    this.#view = window.createTreeView("kiwame.changes", { treeDataProvider: this, canSelectMany: true });
    const on = (names: string[], act: (files: FileRow[]) => Promise<void>) => names.map((name) =>
      commands.registerCommand(`kiwame.${name}`, (row?: Row, picked?: Row[]) => act(filesOf(row && picked?.includes(row) ? picked : row ? [row] : []))));
    this.#commands = [
      ...on(["stage", "stageAll"], (files) => withGit("stage this", () => git.stage(urisOf(files)))),
      ...on(["unstage", "unstageAll"], (files) => withGit("unstage this", () => git.unstage(urisOf(files)))),
      ...on(["discard"], (files) => this.discard(files)),
      commands.registerCommand("kiwame.openChange", (row: FileRow) => this.open(row)),
    ];
  }

  dispose(): void {
    for (const d of [this.#view, this.#changed, ...this.#commands]) d.dispose();
  }

  /** What the tests see of the list. */
  get shows(): { groups: GroupRow[]; message?: string; badge?: number } {
    return { groups: this.#groups, message: this.#view.message, badge: this.#view.badge?.value };
  }

  /** Shows the repo as it is now. */
  refresh(): void {
    const view = this.#git.view;
    this.#groups = view ? changeRows(view, workspace.getConfiguration("kiwame.changes").get("view", "list")) : [];
    this.#view.message = view && !this.#groups.length ? "No changes." : undefined;
    const files = view ? changedFiles(view) : 0;
    this.#view.badge = files ? { value: files, tooltip: count(files, "changed file") } : undefined;
    this.#changed.fire();
  }

  getChildren(row?: Row): Row[] {
    if (!row) return this.#groups;
    return row.kind === "file" ? [] : row.rows;
  }

  getTreeItem(row: Row): TreeItem {
    if (row.kind === "file") {
      const item = new TreeItem(row.change.uri);
      item.id = `${row.group}/${row.folder}/${row.name}`;
      item.label = row.name;
      item.iconPath = ThemeIcon.File;
      if (workspace.getConfiguration("kiwame.changes").get("view") !== "tree") item.description = row.folder;
      item.contextValue = `file.${row.group}`;
      item.command = { command: "kiwame.openChange", title: "Open the change", arguments: [row] };
      return item;
    }
    const item = new TreeItem(row.name, TreeItemCollapsibleState.Expanded);
    if (row.kind === "folder") {
      item.id = `${row.group}/${row.path}/`;
      item.resourceUri = Uri.joinPath(this.#git.view?.root ?? Uri.file("/"), row.path);
      item.iconPath = ThemeIcon.Folder;
    } else {
      item.id = row.group;
      item.description = String(filesOf([row]).length);
    }
    item.contextValue = `${row.kind}.${row.group}`;
    return item;
  }

  async open({ group, name, change }: FileRow): Promise<void> {
    if (group === "conflicts") return void commands.executeCommand("git.openMergeEditor", change.uri);
    const staged = group === "staged";
    const [before, after] = this.#git.sides(change, staged);
    const where = staged ? "Staged" : "Not staged";
    const { status } = change as { status: number };
    if (status === Status.untracked) await commands.executeCommand("vscode.open", change.uri);
    else if (status === Status.addedToIndex) await commands.executeCommand("vscode.open", after, undefined, `${name} (New)`);
    else if (status === Status.deleted || status === Status.deletedFromIndex) await commands.executeCommand("vscode.open", before, undefined, `${name} (Deleted)`);
    else await commands.executeCommand("vscode.diff", before, after, `${name} (${where})`);
  }

  async discard(files: FileRow[]): Promise<void> {
    const [first] = files;
    if (!first) return;
    const isNew = ({ change }: FileRow) => (change as { status: number }).status === Status.untracked;
    const fresh = files.filter(isNew).length;
    const what = files.length === 1 ? (fresh ? `Delete the new file ${first.name}?` : `Discard the changes in ${first.name}?`) : `Discard the changes in ${count(files.length, "file")}?`;
    const also = fresh && files.length > 1 ? `${count(fresh, "new file")} will be deleted. ` : "";
    const yes = files.length === 1 && fresh ? "Delete" : "Discard";
    if (await window.showWarningMessage(what, { modal: true, detail: `${also}You can’t undo this.` }, yes) !== yes) return;
    await withGit("discard this", () => this.#git.discard(urisOf(files)));
  }
}

const urisOf = (files: FileRow[]): Uri[] => files.map((f) => f.change.uri);

/** A file that is staged and then changed again stands in two groups, and counts once. */
const changedFiles = (view: RepoView): number => new Set([...view.conflicts, ...view.staged, ...view.notStaged].map((c) => c.uri.toString())).size;
