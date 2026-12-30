# Notes for agents

- Read `docs/DESIGN.md` whole before the first change. The code follows it, so a change to what it says changes it in the same pull request.
- Write the failing test first. `CONTRIBUTING.md` says how to run everything.
- Every rule about keys, to-dos, checks and the seal lives in `packages/checker`, as a plain function. That package imports nothing from `vscode`.
- No color is typed by hand. Colors come from `@vaporsoft-dev/design-system`, through files that a script in `scripts/` writes.
- No new package without a reason in the pull request.
- Never log, store, show or send a key that was found, a token or a sign-in code. Test keys are made up and joined from two pieces.
- Text that people read is short, plain and in sentence case. New text is shown to the owner in the pull request.
- A pull request that changes something you can see has pictures in dark and light.

## Branches, commits and pushing

- Small inline fixes are committed straight to `main`.
- Larger work gets a branch named `<type>/<short-description>`, such as `feat/seal-panel` or `fix/token-renewal`, in a git worktree of its own. It reaches `main` through a pull request.
- Commit always, in logical steps. Messages are Conventional Commits, such as `feat: add the seal panel` or `fix(checker): count skipped checks`.
- **Ask the owner before every push.** Push only after a yes.
- **Code written by an agent is merged only through a pull request that the owner has reviewed,** apart from small inline fixes. A pull request is merged once CI passes.
- CI itself needs no approval.
- Tests run on GitHub's machines. Set up no tests, Docker or sandboxes on the owner's PC without asking.

## Versions

- Semantic Versioning 2.0.0, strictly. The repo started at `v0.0.0-alpha` and goes up from there.
- PATCH: fixes that change nothing about how it is used. MINOR: features that break nothing. MAJOR: breaking changes. Below 1.0 a breaking change raises MINOR instead.
- Labels come in this order: `-alpha`, `-beta`, `-rc`, then none. A repeated label is numbered from 2, such as `v1.0.0-beta.2`.
- Raise the version in the same commit or pull request as the work, with its lines in the changelog. All packages share one version.

## Tags and releases

- A tag is `v` and the version, on a commit of `main` that has that version. One tag per version, and no other tags of any kind.
- Every tag has one GitHub release with the tag as its title. It is a pre-release if the version has a label.
- The owner decides when there is a release. Nobody tags without their word.
- Push the tag with Git first, then make the release with `gh release create <tag> --verify-tag`. Never use `--no-verify` to get round a hook.
- A published tag is never moved, renamed or deleted, and a release is never deleted.

## Protection

Turn all of this on before any feature work, then read it back from GitHub to confirm it. If GitHub can't enforce one of them, tell the owner which.

| File in `.github/rulesets/` | Applies to | Rules | Who may skip it |
| --- | --- | --- | --- |
| `main-history.json` | `main` | No force pushes, no deleting | Nobody |
| `main-pull-request.json` | `main` | Pull request required, 0 approvals, the check `ci` must pass | Repo admins, for small inline fixes |
| `version-tags-kept.json` | Tags starting with `v` | No changing, no deleting | Nobody |
| `version-tags-only.json` | All tags | No creating, except names shaped like a version | Nobody |

The files do nothing by themselves. This turns them on and reads them back:

```sh
gh api -X POST repos/vaporsoft-dev/kiwame/rulesets --input .github/rulesets/<file>
gh api -X PUT  repos/vaporsoft-dev/kiwame/immutable-releases
gh api repos/vaporsoft-dev/kiwame/rulesets --jq '.[] | [.id, .name, .enforcement] | @tsv'
gh api repos/vaporsoft-dev/kiwame/immutable-releases --jq .enabled
```

Immutable releases keep a published release's files and tag from being changed. An admin can still delete a release on GitHub, so that part is a rule for people. Never test the tag rules by pushing a tag, because one that gets through can't be deleted.
