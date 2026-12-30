// What the checker and an editor say to each other, beside the standard Language Server Protocol.
import type { Range } from "vscode-languageserver";

/** Our own messages. An editor that doesn't list one in `StartOptions.knows` never gets it. */
export const Message = {
  gitChanged: "kiwame/gitChanged",
  state: "kiwame/state",
  todos: "kiwame/todos",
  signIn: "kiwame/signIn",
  signOut: "kiwame/signOut",
  refresh: "kiwame/refresh",
  secret: "kiwame/secret",
  fetch: "kiwame/fetch",
} as const;

/** What an editor sends as `initializationOptions`. */
export interface StartOptions {
  /** The path of the Git program. */
  git?: string;
  /** A folder of our own on this computer. */
  storage?: string;
  /** The client id of the GitHub app. */
  clientId?: string;
  /** The messages of ours that this editor handles. */
  knows?: (keyof typeof Message)[];
}

/** One word in a comment. `name` is the entry of the settings that it counts as. */
export interface TodoMark {
  name: string;
  word: Range;
  marks: Range;
  comment: Range;
}

export interface TodosParams {
  uri: string;
  version: number;
  todos: TodoMark[];
}

export type Moment =
  | "noRepo" | "conflict" | "changed" | "leftovers" | "clean" | "noCommit"
  | "notOnGitHub" | "notPushed" | "signedOut" | "signingIn" | "loading"
  | "offline" | "noAccess" | "starting" | "noChecks" | "failed"
  | "running" | "heldBack" | "sealed";

export type Mark = "検" | "改" | "未" | "無";

export interface CommitName {
  id: string;
  short: string;
}

export interface Leftover {
  id: string;
  kind: "key" | "todo";
  word?: string;
  file: string;
  line: number;
  holds: boolean;
  canDelete: boolean;
  in?: "staged" | "commit" | "onGitHub";
  commit?: string;
}

export interface CheckRow {
  name: string;
  result: "passed" | "running" | "queued" | "failed";
  ignored: boolean;
  seconds?: number;
  url: string;
}

/** Everything the tab shows about one repo. */
export interface State {
  repo: string;
  moment: Moment;
  mark: Mark;
  head?: CommitName;
  lastSealed?: CommitName;
  leftovers: Leftover[];
  checks: CheckRow[];
}
