import type { Change } from "../git.d.ts";
import type { RepoView } from "./button.ts";

/** The numbers that VS Code's Git gives these states. */
export const Status = { addedToIndex: 1, deletedFromIndex: 2, deleted: 6, untracked: 7 } as const;

export type GroupId = "conflicts" | "staged" | "notStaged";
export interface FileRow { kind: "file"; group: GroupId; change: Change; name: string; folder: string }
export interface FolderRow { kind: "folder"; group: GroupId; name: string; path: string; rows: Row[] }
export interface GroupRow { kind: "group"; group: GroupId; name: string; rows: Row[] }
export type Row = FileRow | FolderRow | GroupRow;

const GROUPS: [GroupId, string][] = [["conflicts", "Conflicts"], ["staged", "Staged"], ["notStaged", "Not staged"]];

/** The rows of the Changes list. A group with nothing in it is left out. */
export function changeRows(view: RepoView, look: "list" | "tree"): GroupRow[] {
  const root = `${view.root.path.replace(/\/$/, "")}/`;
  return GROUPS.flatMap(([group, name]) => {
    const files = view[group].map((change): FileRow => {
      const path = change.uri.path.startsWith(root) ? change.uri.path.slice(root.length) : change.uri.path;
      const cut = path.lastIndexOf("/");
      return { kind: "file", group, change, name: path.slice(cut + 1), folder: path.slice(0, Math.max(cut, 0)) };
    }).sort((a, b) => a.folder.localeCompare(b.folder) || a.name.localeCompare(b.name));
    return files.length ? [{ kind: "group", group, name, rows: look === "tree" ? nest(group, files, "") : files }] : [];
  });
}

/** Puts files into folders, the folders first. A folder that holds only one other shares its row. */
function nest(group: GroupId, files: FileRow[], above: string): Row[] {
  const inside = new Map<string, FileRow[]>();
  const here: FileRow[] = [];
  for (const file of files) {
    if (file.folder === above) here.push(file);
    else {
      const [next = ""] = file.folder.slice(above ? above.length + 1 : 0).split("/");
      inside.set(next, [...(inside.get(next) ?? []), file]);
    }
  }
  const folders = [...inside].map(([name, within]): FolderRow => {
    const path = above ? `${above}/${name}` : name;
    const rows = nest(group, within, path);
    const [only] = rows;
    return rows.length === 1 && only?.kind === "folder" ? { ...only, name: `${name}/${only.name}` } : { kind: "folder", group, name, path, rows };
  });
  return [...folders, ...here];
}

/** Every file below these rows, each once. */
export function filesOf(rows: Row[]): FileRow[] {
  return [...new Set(rows.flatMap((r) => (r.kind === "file" ? [r] : filesOf(r.rows))))];
}
