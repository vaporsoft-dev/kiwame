import type { Uri } from "vscode";
import { expect, test } from "vitest";
import type { Change } from "../src/git.d.ts";
import { type MainButton, mainButton, type RepoView } from "../src/tab/button.ts";

const files = (n: number): Change[] => Array.from({ length: n }, (_, i) => ({ uri: { path: `/r/${i}` } }) as Change);
const repo = (more: Partial<RepoView> = {}): RepoView => ({
  root: { path: "/r" } as Uri, name: "r", branch: "main", commit: "a41c9e2", upstream: true, remote: true, ahead: 0, behind: 0,
  message: "", staged: [], notStaged: [], conflicts: [], ...more,
});
const says = (view: RepoView | undefined, more: Partial<{ state: Parameters<typeof mainButton>[1]; setting: Parameters<typeof mainButton>[2] }> = {}): MainButton =>
  mainButton(view, more.state ?? "ok", more.setting ?? "commit");

test.each([
  ["files are staged", repo({ staged: files(2), notStaged: files(3) }), "Commit 2 files", "commit"],
  ["files changed, none staged", repo({ notStaged: files(2) }), "Commit 2 files", "commit"],
  ["no message yet", repo({ notStaged: files(2), message: "" }), "Commit 2 files", "commit"],
  ["nothing changed, commits not pushed", repo({ ahead: 1 }), "Push 1 commit", "push"],
  ["nothing to do", repo(), "Nothing to commit", "none"],
  ["files in conflict", repo({ conflicts: files(1), staged: files(2) }), "Open Source Control", "sourceControl"],
])("%s", (_, view, text, does) => {
  expect(says(view)).toEqual({ text, does });
});

test("a folder without a repo offers to make one", () => {
  expect(says(undefined, { state: "noRepo" })).toEqual({ text: "Initialize repository", does: "init" });
});

test("a folder inside a repo offers that repo, and never a new one", () => {
  expect(says(undefined, { state: "repoAbove" })).toEqual({ text: "Open repository", does: "openAbove" });
});

test("without a folder it offers to open one", () => {
  expect(says(undefined, { state: "noFolder" })).toEqual({ text: "Open folder", does: "openFolder" });
});

test("with Git switched off it offers the setting, and in a folder without trust the trust", () => {
  expect(says(undefined, { state: "gitOff" }).does).toBe("gitSetting");
  expect(says(undefined, { state: "notTrusted" }).does).toBe("trust");
});

test('commitAndPush says "Commit and push 2 files"', () => {
  expect(says(repo({ notStaged: files(2) }), { setting: "commitAndPush" })).toEqual({ text: "Commit and push 2 files", does: "commit" });
});

test("1 file has no s", () => {
  expect(says(repo({ staged: files(1) })).text).toBe("Commit 1 file");
  expect(says(repo({ ahead: 3 })).text).toBe("Push 3 commits");
});

test("a bare commit never offers a push", () => {
  const bare = repo({ branch: undefined, ahead: 2 });
  expect(says(bare)).toEqual({ text: "Nothing to commit", does: "none" });
  expect(says({ ...bare, staged: files(1) }, { setting: "commitAndPush" }).text).toBe("Commit 1 file");
});

test("a repo without a remote never offers a push", () => {
  const alone = repo({ remote: false, upstream: false, ahead: 2 });
  expect(says(alone).does).toBe("none");
  expect(says({ ...alone, staged: files(1) }, { setting: "commitAndPush" }).text).toBe("Commit 1 file");
});

test("a new branch without commits of its own can still be pushed", () => {
  expect(says(repo({ upstream: false }))).toEqual({ text: "Push branch", does: "push" });
});

test("a repo without any commit offers no push", () => {
  expect(says(repo({ commit: undefined, upstream: false })).does).toBe("none");
});
