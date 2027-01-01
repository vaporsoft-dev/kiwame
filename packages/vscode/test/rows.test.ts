import { expect, test } from "vitest";
import type { RepoView } from "../src/tab/button.ts";
import { changeRows, filesOf, type Row } from "../src/tab/rows.ts";

const files = (...names: string[]) => names.map((n) => ({ uri: { path: `/r/${n}` } })) as unknown as RepoView["staged"];
const repo = (more: Partial<RepoView>): RepoView => ({
  root: { path: "/r" } as RepoView["root"], name: "r", branch: "main", upstream: true, remote: true, ahead: 0, behind: 0, message: "", staged: [], notStaged: [], conflicts: [], ...more,
});
const text = (rows: Row[], deep = 0): string[] => rows.flatMap((r) => [`${"  ".repeat(deep)}${r.name}${r.kind === "file" && r.folder ? ` (${r.folder})` : ""}`, ...(r.kind === "file" ? [] : text(r.rows, deep + 1))]);

test("hides a group with nothing in it", () => {
  expect(text(changeRows(repo({}), "list"))).toEqual([]);
  expect(text(changeRows(repo({ notStaged: files("a.ts") }), "list"))).toEqual(["Not staged", "  a.ts"]);
});

test("conflicts come first, then what is staged", () => {
  expect(changeRows(repo({ conflicts: files("a"), staged: files("b"), notStaged: files("c") }), "list").map((g) => g.name)).toEqual(["Conflicts", "Staged", "Not staged"]);
});

test("a row in the list has its folder", () => {
  expect(text(changeRows(repo({ staged: files("src/b.ts", "read me.md", "src/a.ts", "src/deep/c.ts") }), "list")))
    .toEqual(["Staged", "  read me.md", "  a.ts (src)", "  b.ts (src)", "  c.ts (src/deep)"]);
});

test("folders nest when the setting says tree", () => {
  const rows = changeRows(repo({ staged: files("src/b.ts", "read me.md", "src/deep/er/c.ts", "lib/x/y.ts", "lib/x/z.ts") }), "tree");
  const names = (r: Row[], deep = 0): string[] => r.flatMap((x) => ["  ".repeat(deep) + x.name, ...(x.kind === "file" ? [] : names(x.rows, deep + 1))]);
  expect(names(rows)).toEqual(["Staged", "  lib/x", "    y.ts", "    z.ts", "  src", "    deep/er", "      c.ts", "    b.ts", "  read me.md"]);
  expect(filesOf(rows)).toHaveLength(5);
});

test("a file that is picked with its folder counts once", () => {
  const [group] = changeRows(repo({ staged: files("src/a.ts", "src/b.ts") }), "tree");
  expect(filesOf([group!, ...group!.rows, ...filesOf([group!])])).toHaveLength(2);
});
