// What the Commit panel and the extension say to each other. The page uses this file too, so it imports nothing from vscode.
import { canPush, count, type MainButton, type RepoState, type RepoView } from "./button.ts";

const ACTIONS = ["main", "more", "branch", "pull", "push", "settings", "look"] as const;
export type Action = (typeof ACTIONS)[number];

/** What the page says: something was pressed, or the message was typed. `n` counts the changes to the message. */
export type Said = { do: Action } | { message: string; n: number };

export interface Shown {
  /** The branch, or the short id of a bare commit. Missing without a repo. */
  branch?: string;
  /** Missing where there is nothing to pull from or push to. */
  behind?: number;
  ahead?: number;
  /** Missing when there is nothing to write a message for. */
  message?: string;
  /** The last change to the message that the page sent and that is in `message`. */
  n: number;
  /** One sentence above the button. */
  says?: string;
  button: MainButton;
  /** While Git works, nothing can be pressed. */
  busy: boolean;
}

export function isSaid(message: unknown): message is Said {
  if (typeof message !== "object" || message === null) return false;
  if ("do" in message) return ACTIONS.some((a) => a === message.do);
  return "message" in message && typeof message.message === "string" && "n" in message && typeof message.n === "number";
}

const SAYS: Partial<Record<RepoState, string>> = {
  noFolder: "Open a folder first.",
  noRepo: "This folder isn’t a Git repo yet.",
  repoAbove: "This folder is part of a repo that starts further up.",
  gitOff: "Git is switched off in VS Code.",
  notTrusted: "Git is off in a folder that you don’t trust.",
};

export function shown(view: RepoView | undefined, state: RepoState, button: MainButton, n: number, busy: boolean): Shown {
  if (!view) return { says: SAYS[state], button, n, busy };
  const conflicts = view.conflicts.length;
  return {
    branch: view.branch ?? view.commit?.slice(0, 7) ?? "",
    ...(canPush(view) && { behind: view.behind, ahead: view.ahead }),
    ...(conflicts ? { says: `${count(conflicts, "file")} ${conflicts === 1 ? "is" : "are"} in conflict.` } : { message: view.message }),
    button, n, busy,
  };
}
