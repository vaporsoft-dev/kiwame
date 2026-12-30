import type { Uri } from "vscode";
import type { Change } from "../git.d.ts";

/** What the tab knows of the repo that it shows. */
export interface RepoView {
  root: Uri;
  name: string;
  /** Missing on a bare commit. */
  branch?: string;
  /** Missing before the first commit. */
  commit?: string;
  /** Whether the branch has a branch on a remote that it follows. */
  upstream: boolean;
  /** Whether there is a remote to push to. */
  remote: boolean;
  /** Commits that the remote doesn't have, and the other way round. */
  ahead: number;
  behind: number;
  message: string;
  staged: Change[];
  notStaged: Change[];
  conflicts: Change[];
}

export type RepoState = "ok" | "starting" | "noFolder" | "noRepo" | "repoAbove" | "gitOff" | "notTrusted";

export interface MainButton {
  text: string;
  does: "commit" | "push" | "sourceControl" | "init" | "openAbove" | "openFolder" | "gitSetting" | "trust" | "none";
}

export const count = (n: number, what: string): string => `${n} ${what}${n === 1 ? "" : "s"}`;

/** Whether a push can work: a branch with a commit, and somewhere to push it. */
export const canPush = (view: RepoView): boolean => Boolean(view.branch && view.commit && view.remote);

const WITHOUT_REPO: Record<Exclude<RepoState, "ok">, MainButton> = {
  starting: { text: "Nothing to commit", does: "none" },
  noFolder: { text: "Open folder", does: "openFolder" },
  noRepo: { text: "Initialize repository", does: "init" },
  repoAbove: { text: "Open repository", does: "openAbove" },
  gitOff: { text: "Open the setting", does: "gitSetting" },
  notTrusted: { text: "Manage trust", does: "trust" },
};

/** The one main button of the Commit panel. */
export function mainButton(view: RepoView | undefined, state: RepoState, setting: "commit" | "commitAndPush"): MainButton {
  if (state !== "ok") return WITHOUT_REPO[state];
  if (!view) return WITHOUT_REPO.starting;
  if (view.conflicts.length) return { text: "Open Source Control", does: "sourceControl" };
  const files = view.staged.length || view.notStaged.length;
  if (files) return { text: `${setting === "commitAndPush" && canPush({ ...view, commit: view.commit ?? "first" }) ? "Commit and push" : "Commit"} ${count(files, "file")}`, does: "commit" };
  if (canPush(view) && view.ahead) return { text: `Push ${count(view.ahead, "commit")}`, does: "push" };
  if (canPush(view) && !view.upstream) return { text: "Push branch", does: "push" };
  return { text: "Nothing to commit", does: "none" };
}
