# Kiwame for VS Code: the design

What the extension does, how it looks and how it is put together. The code follows this text, and a pull request that changes what it says changes it here too.

Kiwame has a tab of its own in VS Code, where you commit, see your changes and see whether a commit is sealed. A commit is sealed once nothing is left behind in the code and all its checks on GitHub have passed. The extension also turns TODO and FIX comments into badges in the editor. The seal and the badges are two modules, and each can be switched on or off in the settings. The changelog says which parts are built.

```mermaid
flowchart TB
  subgraph pc["Your PC"]
    vs["VS Code extension: draws the tab, runs Git's actions, keeps the sign-in"]
    zed["Zed extension, later: shows keys and to-dos"]
    ck["The checker: finds keys and to-dos, reads the checks, decides the seal"]
    git["Git: files, commits, branches"]
  end
  gh["GitHub: checks of each commit, through our read-only app"]
  vs <-->|state, leftovers, sign-in| ck
  zed <-.->|the same program| ck
  ck -->|reads| git
  ck -->|asks| gh
```

The checker decides and the editor draws, so Zed can use the same rules later.

## 1. The main rules

- The extension is called Kiwame, written with one kanji, 極, like Akira 彰, Kata 形 and Sen 銭. 極 is its icon and its product mark. On old Japanese woodblock prints a 極 seal meant approved. The kanji of the seal stay as they are.
- The extension has its own tab in the activity bar and can nearly replace Source Control.
- The Seal panel comes directly under Commit, so it is the first thing you read after the commit box. Checks comes next, above Changes.
- The mark sits on the right with no box around it. 検 in carmine means sealed. 改 in yellow means changed since the seal, until GitHub has checked the new commit. Gray 未 means failing or not there yet. Gray 無 means there is no repo.
- All marks lean the same way. When the mark changes, the old one lifts off and the new one is stamped.
- Every feature can be switched on or off, in VS Code's Settings screen and in `settings.json`. There are no settings inside the tab.
- You have to be signed in to GitHub for the seal to work.
- The sign-in is our own GitHub app, which can only read checks.
- Everything visual comes from the Vaporsoft design system.
- Zed follows later, and the design has to leave room for it.
- One separate checker program holds the rules. VS Code runs it now and Zed later.
- For now, leftovers are only TODO comments and exposed keys.
- A TODO comment shows as a badge in the editor: a yellow outline, a slightly darker inside and yellow text. FIX gets a badge in a color of its own.
- Every word has a color for its badge and one for its text. More words can be added without new code.
- Everything that can be configured is configurable. The defaults are the Vaporsoft palette and look.
- Badges have the design system's square corners, 2 px. Softer corners stay a choice in the settings.
- It is one extension with two modules, the seal and the badges. Each is switched on or off in the settings.
- Code, window and badges use the design system's palette for code and editors.
- Every leftover has actions of its own. The first click goes to its line. The second one, on Delete, removes the line of a key or the comment of a to-do. After that the row offers Undo for 15 seconds. A setting changes the time, and Ctrl+Z works too.
- GitHub's checks alone decide the seal. Your PC shows leftovers and VS Code's errors, and never builds or tests by itself.
- A repo without checks on GitHub never gets a seal. It shows 無 and "No checks".
- Exposed keys hold the seal back. TODO and FIX only warn. Settings change both.
- Merge conflicts, stashes and the history graph stay in Source Control, with a button that goes there.
- The seal module owns the Seal and Checks panels. A later module adds rows to the groups in Checks, not a panel.
- A failed check is the only thing that sends a notification.
- With both modules off, the tab keeps Commit and Changes. VS Code's own menu can hide the tab's icon.
- Delete is a bin that takes the eye's place on the row, so a fast double-click deletes nothing. A to-do beside code loses only its comment. A key inside a longer line loses only its value. A file without other unsaved changes is saved after a delete.

**Not part of this**

- Local builds or tests, code formatting, and anything that writes to GitHub apart from Git's own push.
- GitHub Enterprise Server, GitLab and other hosts. VS Code in the browser (vscode.dev).
- The Zed extension itself. Section 9 says what it can and can't do.

## 2. The tab and the badges

### Two modules

Commit and Changes are the base of the extension. Everything else belongs to one of two modules.

|  | Base | Badges | Seal |
| --- | --- | --- | --- |
| Switch | None | `kiwame.todoBadges.enabled` | `kiwame.seal.enabled` |
| Shows | Commit, Changes, and the number of changed files on the tab's icon | Badges in the editor and marks beside the scroll bar | Seal and Checks, view, delete and undo for each leftover, lines under keys, the item in the status bar, one notification |
| Settings | `kiwame.commit.*` and `kiwame.changes.*` | `kiwame.todoBadges.*` | `kiwame.seal.*` |
| Sign-in to GitHub | Not needed | Not needed | Needed for the checks |
| Checker | Not needed | Needed | Needed |
| Folder | `src/tab/` | `src/modules/badges/` | `src/modules/seal/` |

Both modules share the checker, the code that finds words in comments, and the word list in `kiwame.todoBadges.words`. The seal reads that list even with the badges off.

| Badges | Seal | What is left |
| --- | --- | --- |
| On | On | Everything |
| Off | On | TODO is a plain comment again. The seal still lists it |
| On | Off | Commit, Changes and the badges. No item in the status bar, no warnings under keys, and nothing is asked from GitHub. The stored sign-in stays |
| Off | Off | Commit and Changes. The checker isn't running |

- A switch works at once, with no reload. VS Code hides the two panels by itself, through the `when` rule on each view.
- The checker starts with the first module that needs it and stops with the last.
- A new module is one folder in `src/modules/`, one line in the list of modules, and a settings block of its own that starts with `enabled`.

### The panels

The panels stand in this order: Commit, Seal, Checks, Changes. VS Code calls three to five panels a comfortable maximum. People can drag panels around, and VS Code remembers that.

| Panel | View id | Kind | What it shows |
| --- | --- | --- | --- |
| Commit | `kiwame.commit` | Webview, drawn by us | Branch, pull, push, settings gear, message, main button |
| Seal | `kiwame.seal` | Webview, drawn by us | Title, one sentence, a button when one is needed, the mark on the right |
| Checks | `kiwame.checks` | VS Code's own list | What holds the seal back, what GitHub says, and what is worth a look |
| Changes | `kiwame.changes` | VS Code's own list | Files that are staged, not staged or in conflict |

### Commit

- **Top row:** the branch name, then pull with its count, push with its count, and the gear. Pressing the branch opens VS Code's list to switch or create one. The gear opens the Settings screen filtered to this extension.
- **Message:** one line that grows with the text. It is the same text as the box in Source Control. Ctrl+Enter, or Cmd+Enter on a Mac, commits.
- **Main button:** one button that changes with the situation, as the table shows.
- **Arrow beside the button:** Commit, Commit and push, Open Source Control. It opens as VS Code's list at the top, because a panel can't draw a menu past its own edge.
- **Without a branch:** when Git is on a bare commit, the top row shows the commit's short id, and pull and push are hidden.
- **Without a folder:** the panel says "Open a folder first." with the button "Open folder" \*.

| Situation | Button | What it does |
| --- | --- | --- |
| Files are staged | Commit 2 files | Commits the staged files |
| Files changed, none staged | Commit 2 files | Commits all changed files, new ones included |
| No message yet | Commit 2 files | Puts the cursor in the message box and says "Write a message first" |
| Nothing changed, commits not pushed | Push 1 commit | Pushes, and sets the upstream branch on a first push |
| Nothing to do | Nothing to commit | Outlined and disabled |
| Files in conflict | Open Source Control | Goes to Source Control, where VS Code's merge editor is |
| Folder without a repo | Initialize repository | Makes the folder a Git repo |

A commit is never blocked by a leftover. The Seal panel says "You can still commit".

### Seal

The title is large, the sentence is one or two short lines, and the mark stands on the right at 64 px. Section 3 has every title and sentence. While something runs, the design system's loom loader stands beside the title.

### Checks

The list answers three questions, always in this order, so the most urgent thing is on top.

| Group | What stands in it | With nothing in it |
| --- | --- | --- |
| Holds the seal back | Every leftover that holds it back: exposed keys, and to-dos if the settings say so. The title carries their number | One line with a check mark: "No exposed keys", or "No keys or to-dos left behind" if there are no to-dos either |
| On GitHub | One row per check of the last commit, under the name your CI gives it, with its time or "running", "queued" or "failed". Failed ones stand first, then running, queued and passed. The title says "1 failed", "1 of 3 done" or "all 3 passed" | One line that says why: "waits for your sign-in", "a41c9e2 isn't pushed yet", "this repo has no checks" or "Kiwame isn't added yet" |
| Worth a look | What only warns. First a key that is still in Git, then VS Code's own errors ("3 errors in VS Code"), then the to-dos. The title counts them: "9 TODO, 3 FIX" | The group is hidden |

- **A key's row:** a key icon, "Exposed key" and the file with its line. The icon is red if it holds the seal back and yellow if it only warns.
- **A to-do's row:** a small badge, then what the comment says after the word, then its line. The badge has the word's color and its first letter, T for TODO and F for FIX. A comment without more text shows its word.
- **To-dos stand under their file,** sorted by folder, file and line, so each row has room for its text. With more than 20 to-dos the files start folded.
- If a comment holds a key, the row shows … in the key's place.
- With changes that aren't committed, "On GitHub" folds itself, and its title starts with "last commit:". Those checks are about older code.
- Pressing the arrow on a check opens it on GitHub. Pointing at a row shows the word, the file and the line in full.
- After 200 to-dos the list ends with "and 12 more", which opens VS Code's own search for the words.
- VS Code's errors never hold the seal back. Without any, there is no row for them.

### View, delete and undo

The row of a leftover changes with each step. VS Code shows a row's icons when you point at it, pick it or reach it with the keyboard.

| Step | The row | What a press does |
| --- | --- | --- |
| Before | Its badge, its text and `line 18`, and an eye, View | The row, the eye or Enter opens the file at that line. The list keeps the focus |
| Viewed | The same, and a bin, Delete, where the eye was. A key also has a light bulb, Other ways | The bin or the Delete key removes the leftover. The bulb opens VS Code's list with the ways in section 4. The row itself only goes to the line again |
| Deleted | "TODO deleted", with "Undo, 12 s" counting down and an undo icon | The row, the icon or Enter puts it back |
| Time is over | The row goes away | Ctrl+Z in the file still works |

- One row at a time shows Delete. It goes back to View when you view another row or when the file changes, so a press never hits a different leftover than the one you looked at.
- A new Delete or Undo takes no press in its first half second. That keeps a fast double-click from deleting.
- **Keys on the keyboard:** Enter views. Delete, or Cmd+Backspace on a Mac, deletes a viewed row and views one that wasn't viewed yet. Ctrl+Z or Cmd+Z in the list takes back the newest delete. In the message box Ctrl+Z stays for typing.
- **Several deletes:** each has its own row and its own seconds.
- **For screen readers:** the row's spoken text is "TODO deleted from snapshot.ts, line 18. Press Enter to undo, for 15 seconds." It stays the same while the seconds run, so nothing is read out every second.
- **A key that was already committed:** its row about the commit stays after the delete, because the key is still in Git. That row has no Delete. Pressing it opens the file as it was in that commit.
- There is no question before a delete and no notification after it. The row is the message.

### Changes

- Groups: Conflicts, Staged, Not staged. A group with nothing in it is hidden. With no changes at all it says "No changes."
- A row has the file's icon, its name, its folder in quiet text and Git's letter on the right. Git's letters and colors come from VS Code, by giving the row its `resourceUri`.
- Buttons on a row: Stage or Unstage, and Discard. Discard asks first, with "You can't undo this."
- Buttons on a group: Stage all or Unstage all.
- Pressing a row opens the diff. A file in conflict opens the merge editor.
- The tab's icon carries the number of changed files.

### Status bar and notifications

- One item at the left, with one icon and short text. Pressing it opens the tab.
- While the tab is open it uses VS Code's own icons. While the tab is closed it shows the small mark instead, so the seal stays in sight.
- One notification exists: "test (ubuntu-latest) failed for 7be0d15." with the button "Open on GitHub". It comes once per commit and only for the commit you are on.

### TODO badges in the editor

A badge is a mark on a word in a comment, such as `// TODO: read the folder from the settings` in C#. It is a feature of its own: it works in every file, with the seal off and without a sign-in.

- **Which words:** TODO and FIX at first, whole words in capitals, only inside comments. FIXME counts as FIX unless it has its own entry. The Checks panel and the seal use the same words.
- **What it covers:** the word, and the colon if one follows directly. A setting widens it to the slashes or the whole comment.
- **Look:** a 1 px outline in the word's color, the same color at 14 percent inside, and semibold text. The corners are the design system's 2 px.
- **On light themes:** the inside is 12 percent, and the text is mixed with 12 percent ink so it stays easy to read.
- **Room:** 2 px of space inside on each side, without moving any code. Section 8 says how.
- **Beside the scroll bar:** a small mark in the word's color for each badge.
- **When a setting changes:** open files change at once, with no reload.
- **One badge per line:** only the first word on a line gets one, so a line stays calm.

One entry in the settings is one word: `"FIX": "blue"`. A second color after a comma is for the text: `"FIX": "blue, ink"`. Without it the text follows the badge. A color is a name from the palette or a code such as `#6cb6ff`. A color that isn't valid is underlined in the settings, and the badge turns gray.

| Name | Dark | Light | From the design system |
| --- | --- | --- | --- |
| yellow | `#fdb022` | `#b54708` | `warn` |
| blue | `#6cb6ff` | `#175cd3` | `info` |
| green | `#47cd89` | `#067647` | `ok` |
| red | `#f97066` | `#c4261b` | `danger` |
| carmine | `#e5566b` | `#a11f31` | `carmine` |
| gray | `#8f8b84` | `#5a687b` | `theme-mute` |
| ink | `#f2ede6` | `#07080b` | `code-ink` |

The idea comes from extensions such as TODO Highlight and Todo Tree. No code is copied. We left out what makes their settings long: search patterns, borders and cursors per word, text before or after a word, lists of folders, and icons beside the line numbers.

## 3. Every state

One function decides which moment it is. The first line that fits wins.

```ts
type Moment =
  | "noRepo" | "conflict" | "changed" | "leftovers" | "clean" | "noCommit"
  | "notOnGitHub" | "notPushed" | "signedOut" | "signingIn" | "loading"
  | "offline" | "noAccess" | "starting" | "noChecks" | "failed"
  | "running" | "heldBack" | "sealed";

function decide(i: Inputs): Moment {
  if (!i.repo) return "noRepo";
  if (i.conflicts > 0) return "conflict";
  if (i.dirty) return i.lastSealed ? "changed" : i.holding.workingTree > 0 ? "leftovers" : "clean";
  if (!i.head) return "noCommit";
  if (!i.gitHubRemote) return "notOnGitHub";
  if (!i.pushed) return "notPushed";
  if (i.auth !== "signedIn") return i.auth;            // "signedOut" or "signingIn"
  if (i.network === "offline") return i.headWasSealed ? "sealed" : "offline";
  if (i.access === "missing") return "noAccess";
  if (i.checks === "unknown") return "loading";
  if (i.checks === "none") return i.graceOver ? "noChecks" : "starting";
  if (i.checks === "failed") return "failed";
  if (i.checks === "running") return "running";
  return i.holding.head > 0 ? "heldBack" : "sealed";
}

function markOf(m: Moment, lastSealed?: string) {
  if (m === "sealed") return "検";
  if (m === "noRepo" || m === "noChecks" || m === "notOnGitHub") return "無";
  const waits = ["changed", "notPushed", "loading", "offline", "starting", "running"];
  return lastSealed && waits.includes(m) ? "改" : "未";
}
```

- `dirty`: any file that is staged, changed or new and not ignored by Git.
- `pushed`: the commit is in at least one branch that Git knows from the remote.
- `lastSealed`: the newest sealed commit that is the current commit or one of its ancestors.
- `holding`: the number of leftovers that hold the seal back, in the working files or in the commit.
- `graceOver`: true two minutes after the push was seen. If one of the last five commits on the branch had checks, it stays false for ten minutes.

These are the words of each moment.

| Moment | Mark and title | Sentence | Button | Status bar |
| --- | --- | --- | --- | --- |
| leftovers | 未 Not sealed yet | 1 leftover holds the seal back. You can still commit. |  | 1 leftover |
| clean | 未 Not sealed yet | Nothing holds it back. Commit and push to have it checked. |  | Clean |
| changed | 改 Revised | The code changed since a41c9e2 was sealed. 1 leftover holds the seal back. |  | Revised |
| notPushed | 改 Revised or 未 Not sealed yet | a41c9e2 isn't on GitHub yet. Push it to start the checks. |  | Not pushed |
| starting | 改 or 未 | Waiting for the checks of a41c9e2 to start. |  | Waiting |
| running | 改 or 未 | a41c9e2 has passed 1 of 3 checks. |  | 1 of 3 checks |
| sealed | 検 Inspected | a41c9e2 passed all 3 checks. It has 1 to-do left. |  | Sealed |
| failed | 未 Not sealed yet | 7be0d15 failed 1 of 3 checks. Last sealed: a41c9e2. |  | 1 check failed |
| heldBack | 未 Not sealed yet | a41c9e2 passed, but 1 leftover in it holds the seal back. |  | Leftover |
| signedOut | 未 Not sealed yet | Sign in, so it can read the checks of your commits. | Sign in to GitHub | Sign in |
| signingIn | 未 Not sealed yet | Waiting for you on GitHub, in your browser. |  | Waiting for GitHub |
| noAccess | 未 Not sealed yet | This repo is private. Add Kiwame to it on GitHub, once. | Add to this repo | Add to repo |
| loading | 改 or 未 | Asking GitHub about a41c9e2. |  | Asking GitHub |
| offline | 改 or 未 | GitHub can't be reached. It tries again by itself. |  | Offline |
| conflict | 未 Not sealed yet | Finish the merge first. |  | Merge conflict |
| noChecks | 無 No checks | This repo runs no checks on GitHub, so nothing can confirm a commit. |  | No checks |
| notOnGitHub | 無 No checks | This repo isn't on GitHub, so nothing can confirm a commit. |  | Not on GitHub |
| noCommit | 未 Not sealed yet | There is no commit yet. |  | No commit |
| noRepo | 無 No repo | There is no commit to seal. |  | No repo |

- The part about leftovers in "changed" shows only when there are some.
- "It has 1 to-do left" shows only when to-dos are listed. "Last sealed" shows only when there is one.
- A folder that VS Code opened in Restricted Mode shows "Trust this folder to use the tab." with the button "Manage trust" \*.
- With several repos open, the tab follows the repo of the file in the editor, and its name stands before the branch \*.
- If every check is on the list of ignored checks, "noChecks" says "Every check is on your list of ignored checks, so nothing can confirm a commit."

## 4. When a commit is sealed

A commit is sealed when all three are true:

1. It is on GitHub, and every check of that exact commit has finished.
2. No check failed, and at least one passed.
3. No leftover that holds back is in it.

### Reading the checks

- Read both kinds, because some services still report the older one: check runs and commit statuses.
- **Passed:** `success`, `neutral`, `skipped`. If every check is neutral or skipped, the commit counts as having no checks.
- **Running:** a check run that isn't `completed`, or a status that is `pending`.
- **Failed:** everything else, such as `failure`, `timed_out`, `cancelled`, `action_required`, `stale`, and any word we don't know.
- With no statuses at all GitHub still answers `pending`. So look at `total_count` first and ignore the statuses when it is 0.
- When the same check ran twice, the newest counts. Treat the app and the name together as the check's identity.
- All checks of the commit count, not only the ones that `main` requires.
- A seal can come off. If a check is run again or a late one fails, the mark follows.
- The names in `kiwame.seal.ignoredChecks` don't count, and still show in the list with "ignored".

### Remembering seals

- Keep the last 50 sealed commit ids per repo on the PC, in the extension's storage. Never in the repo.
- When a repo is opened for the first time, walk back over at most 20 pushed ancestors and stop at the first whose checks all passed. That one counts as `lastSealed`. Its own leftovers aren't judged, because they are the past.
- A remembered seal shows right away, then GitHub is asked again.

### Leftovers

Old code must not hold a new commit back, so only new lines are judged.

- **Compared with:** `lastSealed`. Without one, the point where the branch left the default branch. Without that, the commit before the current one. For a first commit, everything.
- **Judged:** lines that were added or changed since then. To-dos are listed for every file that changed since then.
- **Skipped:** files that Git ignores, binary files, files over 1 MB, lock files, minified files and source maps.
- **Speed:** check the open file 300 ms after you stop typing, and the rest when Git reports a change.

| Leftover | What counts | Effect | Besides Delete |
| --- | --- | --- | --- |
| Exposed key | Private key blocks, and tokens with a known start: `ghp_`, `gho_`, `ghu_`, `ghs_`, `ghr_`, `github_pat_`, `AKIA`, `sk_live_`, `rk_live_`, `xoxb-`, `xoxp-`, `npm_`. Also a text of 20 or more random-looking characters given to a name with key, secret, token or password in it. | Holds back | Move it to `.env` (JavaScript and TypeScript), or This isn't a key |
| To-do | A word from `kiwame.todoBadges.words` inside a comment, TODO and FIX at first | Only warns | Nothing |

- "This isn't a key" adds a comment with `kiwame-ignore` above the line. That comment works for to-dos too.
- "Move it to `.env`" adds the name to `.env`, makes sure Git ignores `.env`, and puts `process.env.NAME` in the code.
- Look for keys in every commit since the comparison point, not only in the end result. A key that was committed and then removed no longer holds back, but its row stays. If that commit is on GitHub, the row says "on GitHub: replace it", because deleting the line doesn't take the key out of Git. If it isn't, it says "still in a41c9e2: undo that commit."
- Never show, log, store or send the key itself. Show the file and line only.
- Debug lines such as `console.log` are out for now. Write each kind of leftover as its own small rule, so that one can be added later.
- Find comments by the rules of each language, so that a word in a text such as `"TODO"` doesn't count. Start with the languages that use `//` and `/* */`, then `#`, `<!-- -->` and `--`. A file type we don't know gets no badges.
- A key that holds back shows as an error in the editor, and one that only warns shows as a warning. The row for VS Code's own errors leaves both out.
- The word and the key rules have ready test cases in `cases/`. Where a case and this text differ, go by the case.

* A key can be gone from the file and still be staged. Judge the staged text too. Such a row says "still staged", holds back, and has a plus, Stage the file again, in place of Delete. The row about a commit stands in "Worth a look", the staged one in "Holds the seal back".

### What a delete removes

The checker works out the exact piece of text, so VS Code and Zed remove the same. It is always one edit.

| Leftover | Where it stands | What goes |
| --- | --- | --- |
| To-do | A comment on a line of its own | The whole line |
| To-do | A comment after code, or between code | Only the comment and the space that set it apart. The code stays |
| To-do | After other words in a comment | From the word to the end of that line. The words before it stay |
| To-do | One line of a longer block comment | That line. The other lines and the marks around the comment stay |
| To-do | The only words in a comment | The whole comment, also when it runs over several lines. In JSX its curly brackets go too |
| Key | A line, or several, that only gives the key to a name | The whole line or lines, with a comment behind it. In JSON also a comma that is left over |
| Key | Inside a longer line, such as a call | Only the value. The quotes stay, so `token: ""` is left |
| Key | A private key block | From BEGIN to END, by the two rows above |
| Key | A private key block without an END in the file | Nothing. The row has only View |

- A to-do's delete stops at the end of its line. The next `//` line stays, even if it goes on with the same sentence.
- After a key's line is gone, code that used its name shows an error in VS Code. That is right, because the code does need a new way to get the key. "Move it to `.env`" is the way that keeps the code working.
- `cases/removals.json` has 29 cases with the text before and after.

### Undo

- A delete is an ordinary edit in VS Code, so Ctrl+Z in the file takes it back like any other. If you do that, the row for undo goes away.
- Undo from the row puts back only the text that was removed, at the place where it stood. It never brings back an older version of the file, so newer work elsewhere stays.
- Follow that place while the file is edited. If the text right around it has changed, take Undo off the row and leave the rest to Ctrl+Z.
- If the file was closed in between, open it again without showing it. Undo only if its text is still what it was after the delete.
- **Saving:** a delete saves the file if it had no other unsaved changes, so that a commit doesn't miss it. A file that had some stays unsaved. Undo does the same. `kiwame.seal.saveAfterDelete` switches it off.
- The removed text stays in memory until the time is over, and is never logged, stored or sent. It is gone from memory as soon as Undo is.

## 5. The settings

VS Code draws both screens from one description, so the Settings screen and `settings.json` always agree. These are all 18 settings. "Todo Badges" and the other names in the Settings screen come from the ids.

| Setting | Default | Choices |
| --- | --- | --- |
| `kiwame.todoBadges.enabled` | `true` | On or off |
| `kiwame.todoBadges.words` | TODO yellow, FIX blue | One entry for each word |
| `kiwame.todoBadges.look` | `outlined` | `outlined`, `outline`, `filled`, `text` |
| `kiwame.todoBadges.corners` | `square` | `square` (2 px), `soft` (4 px) |
| `kiwame.todoBadges.covers` | `word` | `word`, `marks`, `comment` |
| `kiwame.todoBadges.scrollBarMarks` | `true` | On or off |
| `kiwame.seal.enabled` | `true` | On or off |
| `kiwame.seal.keys` | `holdBack` | `holdBack`, `warn`, `ignore` |
| `kiwame.seal.todos` | `warn` | `warn`, `holdBack`, `ignore` |
| `kiwame.seal.ignoredChecks` | None | Names of checks that don't count |
| `kiwame.seal.animate` | `true` | On or off |
| `kiwame.seal.undoSeconds` | `15` | 0 to 300. With 0 no row offers Undo, and Ctrl+Z still works |
| `kiwame.seal.saveAfterDelete` | `true` | On or off |
| `kiwame.commit.mainButton` | `commit` | `commit`, `commitAndPush` |
| `kiwame.commit.whenNothingIsStaged` | `all` | `all`, `ask` |
| `kiwame.changes.view` | `list` | `list`, `tree` |
| `kiwame.seal.statusBar` | `true` | On or off |
| `kiwame.seal.failedCheckNotifications` | `true` | On or off |

This is the block for the badges in `package.json`, because its list of words is the unusual one. The others are ordinary switches and lists of choices.

```json
"configuration": [
  {
    "title": "To-do badges",
    "order": 1,
    "properties": {
      "kiwame.todoBadges.enabled": {
        "type": "boolean",
        "default": true,
        "scope": "language-overridable",
        "order": 1,
        "markdownDescription": "Turns the words below into badges when they stand in a comment. Works with the seal off and without a sign-in."
      },
      "kiwame.todoBadges.words": {
        "type": "object",
        "default": { "TODO": "yellow", "FIX": "blue" },
        "additionalProperties": {
          "type": "string",
          "pattern": "^\\s*$|^\\s*(yellow|blue|green|red|carmine|gray|ink|#[0-9a-fA-F]{6})\\s*(,\\s*(yellow|blue|green|red|carmine|gray|ink|#[0-9a-fA-F]{6})\\s*)?$",
          "patternErrorMessage": "Write a color such as yellow or #6cb6ff. A second one after a comma is for the text."
        },
        "scope": "resource",
        "order": 2,
        "markdownDescription": "One line for each word: its badge color, and after a comma its text color. Without a second color the text follows the badge. Use yellow, blue, green, red, carmine, gray, ink or a code such as #6cb6ff. The Checks panel and the seal use the same words."
      },
      "kiwame.todoBadges.look": {
        "type": "string",
        "default": "outlined",
        "enum": ["outlined", "outline", "filled", "text"],
        "enumItemLabels": ["Outline and soft inside", "Outline only", "Filled", "Colored text only"],
        "scope": "language-overridable",
        "order": 3,
        "markdownDescription": "How a badge is drawn."
      }
    }
  }
]
```

- The words of the other settings are in `packages/vscode/package.json`.
- A default word can't be deleted from an object in the Settings screen, as far as we know. So an empty color (`"FIX": ""`) switches a word off.
- With `language-overridable`, someone can change the badges for one language, such as inside `"[csharp]"` in `settings.json`.
- Every module gets its own block and a switch named `kiwame.<module>.enabled`. The switch for the seal is per window or workspace, because VS Code can't show a panel for one folder and hide it for another.
- Switching the seal off hides both panels at once, through `"when": "config.kiwame.seal.enabled"` on the views. The same event stops looking for keys and asking GitHub. Commit, Changes and the badges stay.
- With "Ask first", a commit with nothing staged asks "Commit all 2 changed files?".
- `kiwame.seal.animate` never overrules VS Code's own setting for less motion.
- Left out on purpose, because changing them would break the meaning: the four marks, their colors and the words beside them.

## 6. How it is put together

One checker program serves both editors, so its rules stay free of VS Code.

- **The checker:** a Node.js program in TypeScript, `packages/checker`. It reads Git, finds leftovers, asks GitHub and decides the moment. It knows nothing about VS Code. Its rules are plain functions with no input or output of their own.
- **The VS Code extension:** `packages/vscode`. It draws what the checker says, runs Git's actions through VS Code, and keeps the sign-in.
- **Between them:** the Language Server Protocol, because both VS Code and Zed can start such a program. Exposed keys travel as ordinary diagnostics and quick fixes, so they also show in the editor and in the Problems panel.
- To-dos don't travel as diagnostics, only exposed keys do, because the badge already marks a to-do.

| Message | Direction | Content |
| --- | --- | --- |
| `initialize` | Editor to checker | Path of Git, storage folder, app client id, and which of our messages the editor knows |
| `kiwame/gitChanged` | Editor to checker | Repo folder. Sent when VS Code's Git reports a change |
| `kiwame/state` | Checker to editor | The whole state below, on every change |
| `kiwame/todos` | Checker to editor | One file's to-dos: the word, and where the word and its comment start and end. Sent on opening and 300 ms after typing |
| `kiwame/removal` | Editor to checker | A file, its version and a leftover's id. Answers with the one edit that deletes it, or with nothing if the file has changed since |
| `kiwame/signIn` | Editor to checker | Answers with the code, the GitHub address and the end time |
| `kiwame/signOut` | Editor to checker | Forgets the sign-in |
| `kiwame/refresh` | Editor to checker | Ask GitHub now. Sent when the window gets the focus |
| `kiwame/secret` | Checker to editor | Get, set or delete the stored sign-in |
| `kiwame/fetch` | Checker to editor | One web request for the editor to make, to `github.com` or `api.github.com` only |

The checker reads the settings through the standard `workspace/configuration` request.

```ts
interface State {
  repo: string;                       // folder
  moment: Moment;
  mark: "検" | "改" | "未" | "無";
  head?: { id: string; short: string };
  lastSealed?: { id: string; short: string };
  leftovers: { id: string; kind: "key" | "todo"; word?: string; text?: string; file: string; line: number; holds: boolean; canDelete: boolean; in?: "staged" | "commit" | "onGitHub"; commit?: string }[];
  checks: { name: string; result: "passed" | "running" | "queued" | "failed"; ignored: boolean; seconds?: number; url: string }[];
}
```

**Modules.** A module is one object with an `id`, the name of its switch, and `start`. The extension starts it when its switch is on. It stops the module when the switch goes off, by disposing of what `start` gave back.

```ts
interface Module {
  id: string;                               // "badges", "seal"
  switch: string;                           // "kiwame.seal.enabled"
  start(use: ModuleTools): Promise<Disposable>;
}
```

**Folders**

```text
packages/checker/src/protocol.ts      messages and types that both sides use
packages/checker/src/rules/           plain functions: comments, words, keys, leftovers, checks, moment
packages/checker/src/git/             runs git and reads its answers
packages/checker/src/github/          requests, sign-in, checks
packages/checker/src/seals.ts         remembers sealed commits
packages/checker/src/server.ts        the language server
packages/vscode/src/extension.ts      starts the base and the modules
packages/vscode/src/checker.ts        starts and stops the checker
packages/vscode/src/tab/              Commit and Changes
packages/vscode/src/modules/host.ts   switches the modules
packages/vscode/src/modules/badges/   the badges module
packages/vscode/src/modules/seal/     the seal module
packages/vscode/webview/              code of the two drawn panels
packages/vscode/media/                styles, fonts and icons from the design system
packages/vscode/test/                 tests in a real VS Code
cases/                                test cases
scripts/                              version.js, palette.mjs, media.mjs, imports.mjs
docs/                                 this design
.github/workflows/                    ci.yml, release.yml
.github/rulesets/                     the four protection files
AGENTS.md  CONTRIBUTING.md  CHANGELOG.md  README.md  LICENSE
```

**Tools.** TypeScript 7.1.2, esbuild 0.28.2, vscode-languageserver 11.0.2, vscode-languageclient 12.0.0, vitest 5.1.2, @vscode/vsce 4.1.1 (Node 22 or later), @vscode/test-electron 4.0.0 (Node 24.5 or later). Tests inside VS Code also need mocha. Use Node 24 in CI. Support VS Code 1.100 and later, and build both programs for Node 20, which is inside that version. Add no other package without a reason in the pull request.

**Settled from VS Code's source code**

- **Which Node.js:** the language client starts the checker with the Node.js that is inside VS Code. Nobody has to install one.
- **Proxies:** VS Code adds a company's proxy and certificates to `fetch` inside an extension, and not in a program of its own. So the checker sends its requests through the extension, with `kiwame/fetch`. In an editor that doesn't know that message, it uses its own `fetch`.

## 7. GitHub

### The app

A GitHub app of our own does the sign-in. It may read checks, commit statuses and metadata, and nothing else. It has no access to code. It uses GitHub's device flow, so there is no private key and no client secret, and its client id is in the source. VS Code's own GitHub sign-in would need the `repo` permission for a private repo, which can also write.

### Signing in

1. The button "Sign in to GitHub" sends `POST https://github.com/login/device/code` with the client id.
2. A dialog shows the code, such as 4F7K-92QD, with "Type this code on GitHub. It works for 15 minutes." and the button "Copy and Open GitHub".
3. The button copies the code and opens the address that GitHub gave, in the browser.
4. The checker asks `POST https://github.com/login/oauth/access_token` at the pace that GitHub names in `interval`. It slows down on `slow_down` and ends on `expired_token` or `access_denied`.
5. The tab goes on by itself. No password and no secret ever reaches the extension.

- An access token lasts 8 hours and is renewed with the refresh token, which lasts 6 months. Renewal needs no client secret for this kind of sign-in. Save the new pair before using it.
- Only one window may renew at a time. Take a lock file in the storage folder, and read the stored pair again after getting it.
- If renewal is refused, the moment becomes `signedOut`.
- VS Code keeps the pair in `SecretStorage`, which is encrypted on that PC. It never goes into settings, logs or files.
- "Sign out" is a command, `kiwame.signOut`. Try VS Code's Accounts menu for it, through an authentication provider of our own, and keep it only if it asks no extra questions.

### A private repo

- Signing in isn't enough. The app also has to be installed on the repo, once. GitHub lets people pick "Only select repositories".
- "Add to this repo" first asks "Add Kiwame to probes?" with "It can read their checks, and can't read or change your code." It then opens the app's install page.
- For an organization's repo, an owner may have to approve it. Then the sentence is "Waiting for an owner of this organization to approve it." \*
- GitHub answers 404 for a private repo that the app can't see. Read that as `noAccess`.

### Asking for checks

| What | Request |
| --- | --- |
| Check runs | `GET /repos/{owner}/{repo}/commits/{sha}/check-runs?per_page=100` |
| Older statuses | `GET /repos/{owner}/{repo}/commits/{sha}/status?per_page=100` |

- Find owner and repo from the remote that the branch pushes to, otherwise from `origin`. Read both address forms, `https://github.com/...` and `git@github.com:...`.
- Ask right after a push, every 15 seconds while checks run, and once a minute after 10 minutes. Once a commit is sealed or failed, ask every 5 minutes while the window has the focus.
- Send the `ETag` of the last answer. An answer of 304 doesn't count against the main limit.
- Send one request at a time. Signed in, GitHub allows 5,000 an hour.
- On 403 or 429, wait as long as `retry-after` or `x-ratelimit-reset` says. Keep showing the last known state.
- Follow the next page when there are more than 100 checks.
- **A public repo without the app:** GitHub's docs say that its checks can be read without the permission. If GitHub still answers 403 or 404, ask once more without the sign-in. If that works, the repo is public, and if it doesn't, the moment is noAccess. Without the sign-in GitHub allows 60 times an hour per internet address.

Only the names of the owner and repo and the commit's id go to GitHub. No code, no telemetry, no other service.

## 8. VS Code and Git

### What to use

| For | Use |
| --- | --- |
| Tab | `viewsContainers.activitybar` with a 24 by 24 icon in one color: 極 alone. The design system has it as `vscode/kiwame.svg` |
| Message box | `repository.inputBox.value`, shared with Source Control |
| Files | `state.indexChanges`, `workingTreeChanges`, `untrackedChanges`, `mergeChanges` |
| Stage, unstage, discard | `add`, `revert`, `clean` |
| Commit, push, pull | `commit(message, { all })`, `push`, `pull`, `fetch` |
| Branches | `getBranches`, `checkout`, `createBranch` |
| New repo | `init` |
| Diff and merge editor | `vscode.diff` on addresses from `toGitUri`. For a conflict `git.openMergeEditor` |
| Sync, undo last commit | The commands `git.sync` and `git.undoCommit` |
| Small marks in the status bar | `contributes.icons` with a small font, because the status bar only takes icons |

Badges use `createTextEditorDecorationType` with `border`, `backgroundColor`, `color`, `borderRadius`, `fontWeight`, `overviewRulerColor`, and its `light` and `dark` versions. One type per word.

Get the Git functions through `vscode.extensions.getExtension('vscode.git')` and `getAPI(1)`. Don't list `vscode.git` in `extensionDependencies`: VS Code switches Git off in a folder that isn't trusted, and would switch the whole extension off with it, the badges too. If Git is switched off in VS Code, the tab says so and offers the setting.

### Limits to design around

- A panel's height can't be fitted to its content. VS Code shares the height and remembers what people drag. So Changes looks empty when there is nothing to commit.
- A tab with several panels has no documented place for a button of ours in its title bar. That is why the gear is in the Commit panel.
- The buttons in a panel's title show only when you point at it.
- A row in VS Code's list can have icons but no real button. That is why "Sign in" is in the Seal panel, and why View, Delete and Undo are icons with their word on hover.
- The icons on a row show only while you point at it, pick it or reach it with the keyboard. So the seconds stand in the row's text, where they always show.
- A row has one icon, one name and one quiet text, and no color of its own for either text. That is why the groups, the order and the icons do the work in Checks. An icon can be a picture of ours, one for light and one for dark themes, so the small badge can follow any color in the settings.
- Git gives no event when someone types in Source Control's message box. Read it again when our panel gets the focus and when Git reports a change.
- Git's functions don't list stashes and can't stage single lines. Source Control does both.
- A badge has no setting for space inside it in VS Code's documented options. Try 2 px first, as extra CSS in the `textDecoration` option, which works outside the documentation. If that fails, draw the line with `outline`, which takes no room. The badge then sits tight around the letters.
- When a badge setting changes, dispose of the decoration type, make a new one and set it on every visible editor.
- The Settings screen can edit a list of names with a text beside each, but not a list of objects. That is why a word and its colors are one line of text. It has no color picker for our settings.

### Safety

- The two drawn panels load nothing from the web. Give each a strict Content Security Policy with a nonce, and limit `localResourceRoots` to `media/`.
- Put text into the panels as text, never as HTML. Branch names and check names come from outside.
- Accept only known messages from a panel.
- Set `untrustedWorkspaces` to `limited`, since VS Code's Git is off there, and `virtualWorkspaces` to `false`.
- Run Git with a list of arguments, never through a shell.
- Open only `https://github.com/` addresses.

## 9. Zed, later

Checked in Zed's docs in December 2026:

- **Can come along:** leftovers with quick fixes, through the checker. Delete is one of them. Without a tab there is no Undo row, so Zed's own undo does that part.
- **Badges, in part:** a language server can color a word's text and its background in Zed, but can't draw an outline. People also have to turn on `semantic_tokens` in Zed's settings, because it is off at first.
- **How it gets there:** a Zed extension can install and start a program from npm.
- **Can't yet:** a tab, a panel or an item in the status bar. A Zed maintainer said in May 2026 that panels are being thought about, but not soon.
- **Also missing:** GitHub sign-in for extensions, checks from CI, a safe place for secrets, and checkboxes of our own in Zed's Settings screen. Settings go in Zed's `settings.json`.
- **So the first Zed version:** leftovers and colored to-do words in the editor, and perhaps a plain message once a commit is sealed. Zed's own Git panel does the committing.

To keep that open, follow four rules now:

1. No import from `vscode` in `packages/checker`. CI fails if there is one.
2. Every rule about the seal lives in the checker, never in the extension.
3. The checker asks the editor for the stored sign-in. Zed will need another store, such as the system's keychain. Decide that when Zed starts.
4. The checker works without any message of our own, so an editor that knows only the standard still gets the leftovers.

## 10. How it looks

Everything comes from the Vaporsoft design system: `@vaporsoft-dev/design-system` on npm. Its `agent/llms.txt` and `docs/USING.md` say how to use it. Copy only the parts that the two panels need into `media/`, and run its `vaporsoft-check` in CI.

**The palette for code and editors**

- The design system's `--code-*` colors are for words in code, and its `--theme-*` colors are for the editor's window. The Vaporsoft themes 1.1.0 already use exactly these, so the extension never colors code or the window itself.
- `--code-*` has no yellow, blue or green. The badges take those from `warn`, `info` and `ok`, which are also the yellow, blue and green that the palette gives a terminal.
- Every badge color is easy to read, at least 4.5 to 1, on both `--theme-ground` and `--code-bg`.
- No color is typed by hand. `scripts/palette.mjs` writes the badge colors from the design system's package, and CI fails on any other color code in the source.

**What goes where**

- **What we draw:** the Commit and Seal panels, with the design system's parts, shape, type and icons.
- **What VS Code draws:** both lists, the title bar, menus and dialogs, with VS Code's own icons.
- **Colors:** text, lines and backgrounds follow the person's theme, through VS Code's color variables. The marks keep the design system's colors in every theme.
- **The marks:** 64 px, turned by 4 degrees counterclockwise. 検 is the design system's Seal. The other three have one line around them and no fill.
- **Yellow:** the design system's `warn`, `#fdb022` in dark and `#b54708` in light. **Gray:** its `theme-mute`.
- **Status bar:** the item keeps the theme's color. Only Revised is yellow, through a color of our own, `kiwame.statusRevised`, that any theme can change. VS Code advises against custom colors there. In a light theme it starts out in the status bar's own text color, because neither yellow of the palette reaches 4.5 to 1 on the carmine bar of Vaporsoft Light.
- **Motion:** the old mark lifts 8 px and fades in 140 ms, then the new one is stamped in 360 ms. With reduced motion on, it simply changes. Nothing moves when the tab opens.
- **Main button with nothing to do:** outlined and quiet, never a big faded red block.
- **Access:** everything works by keyboard. The mark has its title as spoken text. Check both Vaporsoft themes, VS Code's own light and dark, and both high contrast themes.
- **Words:** short, plain sentences in sentence case. "To-do", "leftover", "sealed". Never "error" for something that only warns.
- **Badges:** the design system's 2 px corners. High contrast themes get the outline and no inside.

What the design system lacks is made there first, in `vaporsoft-dev/design-system`. Its folder `platforms/vscode/` has the parts for this extension.

## 11. Tests

All of them run in CI.

- **Rules:** one test per row of the state table and the leftover table, plus every check result in section 4. Use real Git repos that the test makes in a temporary folder.
- **GitHub:** recorded answers with made-up names, for sign-in, renewal, 304, 403, 404, 429, no checks, more than 100 checks and a check that runs again. No test talks to GitHub.
- **Extension:** start it in a real VS Code, open a test repo, commit, switch the seal off and on, and compare the panels and context.
- **Secrets:** a test that puts a made-up key in a file and then searches logs, state messages and storage for it. It must find nothing.
- **Delete and undo:** every case in removals.json, then in a real VS Code two deletes in a row, an edit above and at the place in between, a closed file, a fast double-click, and Ctrl+Z in the list and in the file.
- **Badges:** C#, TypeScript, Python, HTML and YAML files with words in comments, in texts and inside longer words. Check the ranges, a new word, a second color, a wrong color and FIXME.

## 12. Sources

- VS Code: [views](https://code.visualstudio.com/api/ux-guidelines/views), [side bars](https://code.visualstudio.com/api/ux-guidelines/sidebars), [status bar](https://code.visualstudio.com/api/ux-guidelines/status-bar), [settings](https://code.visualstudio.com/api/ux-guidelines/settings), [contribution points](https://code.visualstudio.com/api/references/contribution-points), [Git interface](https://github.com/microsoft/vscode/blob/main/extensions/git/src/api/git.d.ts)
- GitHub: [check runs](https://docs.github.com/en/rest/checks/runs), [commit statuses](https://docs.github.com/en/rest/commits/statuses), [device flow and user tokens](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-a-user-access-token-for-a-github-app), [renewing tokens](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/refreshing-user-access-tokens), [rate limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api), [rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets)
- Zed: [extensions](https://zed.dev/docs/extensions/developing-extensions), [Git](https://zed.dev/docs/git), [panels for extensions](https://github.com/zed-industries/zed/discussions/53403)
- Badges: [colors for words in Zed](https://zed.dev/docs/semantic-tokens), [TODO Highlight](https://github.com/jgclark/vscode-todo-highlight), [Better Todo Tree](https://github.com/FanaticPythoner/better-todo-tree)
