import * as assert from "node:assert/strict";
import type { Uri } from "vscode";
import { mainButton, type RepoView } from "../../src/tab/button.ts";
import { GitSource } from "../../src/tab/git.ts";
import { until } from "../help.ts";
import { TestRepo } from "../repo.ts";

suite("Git through VS Code", () => {
  let repo: TestRepo, git: GitSource;
  const names = (files: { uri: Uri }[]) => files.map((f) => f.uri.path.split("/").at(-1)).sort();
  const view = (): RepoView => {
    assert.ok(git.view, `no repo: ${git.state}`);
    return git.view;
  };
  const button = () => mainButton(git.view, git.state, "commit").text;

  suiteSetup(async () => {
    repo = new TestRepo();
    git = new GitSource();
    git.start();
    await repo.open();
    await until("the repo opens", () => git.view?.root.fsPath === repo.file("").fsPath && git.view.commit !== undefined);
  });
  suiteTeardown(async () => {
    git.dispose();
    await repo.remove();
  });

  test("a first push sets the branch to follow", async () => {
    await until("its commit counts as not pushed", () => button() === "Push 1 commit");
    await git.push();
    await until("the branch follows", () => view().upstream && button() === "Nothing to commit");
    assert.equal(repo.git(["rev-parse", "main"], repo.remote), view().commit);
  });

  test("stage, unstage and commit only what is staged", async () => {
    repo.write("read me.md", "two\n");
    repo.write("ünew.txt", "new\n");
    await until("both show", () => view().notStaged.length === 2);
    await git.stage([repo.file("read me.md"), repo.file("ünew.txt")]);
    await until("both are staged", () => view().staged.length === 2);
    await git.unstage([repo.file("ünew.txt")]);
    await until("one is staged", () => view().staged.length === 1);
    assert.equal(button(), "Commit 1 file");
    git.setMessage("second");
    assert.equal(view().message, "second");
    await git.commit({ push: false });
    await until("the commit", () => view().staged.length === 0 && view().ahead === 1);
    assert.equal(repo.git(["log", "-1", "--format=%s"]), "second");
    assert.deepEqual(names(view().notStaged), ["ünew.txt"]);
  });

  test("with nothing staged a new file is committed too, and pushed", async () => {
    repo.write("read me.md", "three\n");
    await until("both show", () => view().notStaged.length === 2);
    git.setMessage("third");
    await git.commit({ push: true });
    await until("all is pushed", () => button() === "Nothing to commit");
    assert.equal(repo.git(["show", "--format=", "--name-only", "-z", "HEAD"]).split("\0").filter(Boolean).length, 2);
    assert.equal(repo.git(["log", "-1", "--format=%s", "main"], repo.remote), "third");
    assert.equal(view().message, "", "the message box is empty again");
  });

  test("pull brings what someone else pushed", async () => {
    const other = `${repo.home}/other`;
    repo.git(["clone", "--quiet", repo.remote, other], repo.home);
    repo.git(["-c", "user.name=Other", "-c", "user.email=other@example.com", "commit", "--quiet", "--allow-empty", "-m", "fourth"], other);
    repo.git(["push", "--quiet"], other);
    await git.pull();
    await until("the commit is here", () => repo.git(["log", "-1", "--format=%s"]) === "fourth");
  });

  test("discard puts a file back", async () => {
    repo.write("read me.md", "a mistake\n");
    await until("it shows", () => view().notStaged.length === 1);
    await git.discard([repo.file("read me.md")]);
    await until("it is gone", () => view().notStaged.length === 0);
    assert.equal(repo.git(["status", "--porcelain"]), "");
  });
});
