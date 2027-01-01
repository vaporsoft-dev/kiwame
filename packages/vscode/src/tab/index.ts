import { Disposable, type ExtensionContext, window, workspace } from "vscode";
import { ChangesList } from "./changesList.ts";
import { CommitPanel } from "./commitPanel.ts";
import { GitSource } from "./git.ts";

export interface Tab extends Disposable {
  git: GitSource;
  commit: CommitPanel;
  changes: ChangesList;
}

/** The base of the tab: the Commit panel and the Changes list. Both stay when every module is off. */
export function startTab({ extensionUri }: ExtensionContext): Tab {
  const git = new GitSource();
  const commit = new CommitPanel(extensionUri, git), changes = new ChangesList(git);
  const refresh = () => { commit.refresh(); changes.refresh(); };
  const parts = Disposable.from(
    git, changes,
    window.registerWebviewViewProvider("kiwame.commit", commit),
    git.onChange(refresh),
    workspace.onDidChangeConfiguration((e) => { if (e.affectsConfiguration("kiwame.commit") || e.affectsConfiguration("kiwame.changes")) refresh(); }),
  );
  refresh();
  git.start();
  return { git, commit, changes, dispose: () => parts.dispose() };
}
