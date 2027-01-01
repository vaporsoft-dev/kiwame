import * as assert from "node:assert/strict";
import { commands, TabInputText, TabInputTextDiff, window } from "vscode";
import type { Tab } from "../../src/extension.ts";
import { filesOf, type FileRow, type GroupId, type Row } from "../../src/tab/rows.ts";
import { extension, onlyTheEditor, open, resetSettings, set, until } from "../help.ts";
import { TestRepo } from "../repo.ts";
import { shot } from "../shot.ts";

suite("the tab", () => {
  let repo: TestRepo, tab: Tab;
  const names = (id: GroupId) => filesOf(tab.changes.shows.groups.filter((g) => g.group === id)).map((f) => f.name).join();
  const row = (id: GroupId, name: string): FileRow => {
    const found = filesOf(tab.changes.shows.groups.filter((g) => g.group === id)).find((f) => f.name === name);
    assert.ok(found, `${name} isn't listed`);
    return found;
  };
  const opened = () => window.tabGroups.activeTabGroup.activeTab;

  suiteSetup(async () => {
    ({ tab } = await extension());
    repo = new TestRepo();
    await repo.open();
    await until("the repo opens", () => tab.git.view?.root.fsPath === repo.file("").fsPath && tab.git.view.commit !== undefined);
    await commands.executeCommand("workbench.view.extension.kiwame");
  });
  suiteTeardown(async () => {
    await commands.executeCommand("workbench.action.closeAllEditors");
    await repo.remove();
  });
  teardown(resetSettings);

  test("the Commit panel draws itself", async () => {
    await until("its page runs", () => tab.commit.drawn);
  });

  test("says so when nothing has changed", async () => {
    await until("no changes", () => tab.changes.shows.message === "No changes.");
    assert.equal(tab.changes.shows.badge, undefined);
  });

  test("stage and unstage move a file, and the tab counts it once", async () => {
    repo.write("read me.md", "two\n");
    repo.write("new.txt", "new\n");
    await until("both show", () => names("notStaged") === "new.txt,read me.md");
    assert.equal(tab.changes.shows.badge, 2);
    await commands.executeCommand("kiwame.stage", row("notStaged", "read me.md"));
    await until("one is staged", () => names("staged") === "read me.md" && names("notStaged") === "new.txt");
    repo.write("read me.md", "three\n");
    await until("it is in both", () => names("notStaged") === "new.txt,read me.md");
    assert.equal(tab.changes.shows.badge, 2);
    await commands.executeCommand("kiwame.unstage", row("staged", "read me.md"));
    await until("none is staged", () => names("staged") === "");
  });

  test("several picked files are staged together", async () => {
    const picked: Row[] = [row("notStaged", "read me.md"), row("notStaged", "new.txt")];
    await commands.executeCommand("kiwame.stage", picked[0], picked);
    await until("both are staged", () => names("staged") === "new.txt,read me.md");
    await commands.executeCommand("kiwame.unstageAll", tab.changes.shows.groups[0]);
    await until("none is staged", () => names("staged") === "");
  });

  test("a changed file opens as a diff, a new one as itself", async () => {
    await commands.executeCommand("kiwame.openChange", row("notStaged", "read me.md"));
    await until("the diff", () => opened()?.input instanceof TabInputTextDiff);
    assert.equal(opened()?.label, "read me.md (Not staged)");
    await commands.executeCommand("kiwame.openChange", row("notStaged", "new.txt"));
    await until("the file", () => opened()?.input instanceof TabInputText);
  });

  for (const theme of ["Dark", "Light"]) {
    test(`pictures in Vaporsoft ${theme}`, async () => {
      await set("workbench.colorTheme", `Vaporsoft ${theme}`);
      await open("ReportWriter.cs");
      await onlyTheEditor();
      await commands.executeCommand("workbench.view.extension.kiwame");
      await commands.executeCommand("kiwame.stage", row("notStaged", "read me.md"));
      await until("one is staged", () => names("staged") === "read me.md");
      tab.git.setMessage("Collect the report once a minute");
      tab.commit.refresh();
      await shot(`tab-${theme.toLowerCase()}`);
      await commands.executeCommand("kiwame.unstage", row("staged", "read me.md"));
      await until("none is staged", () => names("staged") === "");
    });
  }
});
