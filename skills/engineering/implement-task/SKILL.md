---
name: implement-task
description: Implement a clear ticket, a saved spec or one of its issues, or agreed behavior. Follow the project's rules, build test-first at agreed test points, run the project's checks and hand the diff to a fresh-context review.
disable-model-invocation: true
---

# Implement task

Check setup before starting: ask for `setup-tracker` if a spec or issue destination is missing, or `setup-go-skills` for Go work if `## Go` is missing from the repository config or `## IDE` in `~/.config/agent-skills/user.md`. Wait for setup before continuing.

1. **Read.** Read the task, its acceptance criteria and test points, the repo instructions, and the code and tests around the entry point. Load a saved spec or issue from the named location or the `## Tracker` destination, follow an issue's `Spec:` line, check that the state it describes still holds and set its `Status:` to `in-progress`. If the issue belongs to another repository, stop and give the command to run there. Ask only when an open decision changes the outcome or scope.
2. **Branch.** Unless the `## Branch` section of `~/.config/agent-skills/repos/<owner>-<repo>.md` says `Default branch work: allowed`, read `references/branch.md` and be on this task's branch before the first edit.
3. **Design, then agree test points.** Settle each boundary with `codebase-design`. When the change adds a file or a type, show the files, their types and the one role of each, and wait for approval before writing code. If the task names no test points, propose and confirm them as in `clarify-task` step 3.
4. **Load the language rules.** Load the skills the repository's instruction block lists for each language you touch (for Go, every `go-*` skill whose description matches), with the references whose condition applies. Read the official documentation of an API the change starts using before its first call. A project rule overrides a skill rule only where a repository file states it.
5. **Build one behavior at a time.** Reuse the abstraction neighboring code already has. Write a test at an agreed test point, see it fail for the expected reason, write the least code that passes, then refactor. Take expected values from the criteria. Skip the test only for a change with no observable behavior, and say why. Keep unrelated refactors out.
6. **Check after each behavior.** Run its tests and the language's gate skill, such as `go-gates`, and fix what they report before starting the next one. At the end run the area's full suite and the repo's documented checks. Run `verify-change` when runtime behavior needs it. Fix every failure or point to the recorded waiver, and list for the user what a gate skill leaves to them and any check you could not run.
7. **Review once.** Run `review-change` on the task diff with the acceptance criteria and the comparison point, and nothing else from this session. Fix in-scope blockers and rerun the affected checks.

Done when every acceptance criterion has a passing check or its missing evidence is named, the checks pass, the review has no open blocker in scope, and the changes are uncommitted in the worktree on the right branch. For a saved issue, set `Status:` to `done` and append a dated entry with the evidence under its `## Comments`, editing only that file. Commit, push or publish only when the user authorizes it.

Sources: [Implement](https://www.aihero.dev/skills-implement), [TDD](https://www.aihero.dev/skills-tdd).
