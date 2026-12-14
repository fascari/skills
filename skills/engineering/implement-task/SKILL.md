---
name: implement-task
description: Implement a clear ticket, a saved spec or one of its issues, or agreed behavior. Follow the project's rules, build test-first at agreed test points, run the project's checks, audit the diff against the loaded rules, and hand it to a fresh-context review.
disable-model-invocation: true
---

# Implement task

1. **Read.** Read the task, its acceptance criteria and test points, and the repo instructions for the area it touches. For a saved spec or one of its issues, load them from the place the user names, the `## Tracker` section of `~/.config/agent-skills/repos/<owner>-<repo>.md` or `<memory>/<repo>/specs/<feature>/` (`<memory>` is `$AI_MEMORY_HOME` or `~/.ai-memory`). An issue there may hold only its own file, so follow its `Spec:` line to the spec. Check that the state the spec describes still holds, and set an issue's `Status:` to `in-progress`. When the issue names a repository other than the one this session was opened in, stop and give the command to run from there, since a session loads the instructions and memory of its own repository. Inspect the entry point, nearby code and tests, and the current worktree. Ask before editing only if an unresolved decision changes the outcome or scope.
2. **Design, then agree test points.** Settle the interface and contract at each boundary the change touches, using `codebase-design` when their shape is in question. Agreeing the test points is that design step, so a test written at one tests a decided design. If the task names no test points, propose and confirm them as in `clarify-task` step 3 before writing code.
3. **Load the language rules.** Load the skills for each language the change touches, as the repository's instruction block lists them (for Go, the `go-skills` block from `setup-go-skills`, or else every `go-*` skill whose description matches the change). Read each reference those skills point to whenever its condition applies. A language with no skill set follows the repo's documented conventions and linters. A project rule overrides a skill rule only where a repository file states it.
4. **Build one behavior at a time.**
   - Before adding a client call, query, handler or helper, find how neighboring code already does the same thing and reuse that abstraction.
   - Write a test at an agreed test point, run it and see it fail for the expected reason, and keep that command and failing line as evidence. Then write the least code that makes it pass, and refactor while the tests stay green. Repeat for the next behavior.
   - Assert behavior through the test point, with expected values taken from the criteria rather than recomputed the way the code does.
   - Skip the test only for a change with no observable behavior (configuration, documentation, a pure rename) and say why. Keep refactors outside the task out of the diff.
5. **Check.** Run the repo's documented checks for the affected area: typecheck and single test files as you go, the area's full suite at the end, and the language's gate skill, such as `go-gates`. When the change has runtime behavior the checks cannot show, run `verify-change`. Fix every failure or point to the recorded waiver that covers it. Record any check you could not run.
6. **Audit.** Reread the "Done when" line of every skill you loaded and check the diff against each one. List each skill with pass, or with the file and line that fails, and fix the failures before the review.
7. **Review.** Run `review-change` on the task diff with the acceptance criteria and the raw check output, and nothing else from this session. Fix in-scope blockers and rerun the affected checks.

Done when every acceptance criterion is verified by a passing check or the missing evidence is named, each test point has its failing run recorded, the audit lists every loaded skill as passing, the review has no open blocker in scope, and the changes are in the worktree. For a saved issue, set its `Status:` to `done` and append a dated entry under its `## Comments` with the evidence. Edit only that issue file, since other sessions may work other issues of the same spec. Commit, push or publish only with separate authorization from the user and according to the repo's rules.

Sources: [Implement](https://www.aihero.dev/skills-implement), [TDD](https://www.aihero.dev/skills-tdd).
