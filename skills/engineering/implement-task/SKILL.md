---
name: implement-task
description: Implement a clear ticket, accepted plan increment or agreed behavior. Follow the project's rules, build test-first at agreed test points, run the project's checks, and hand the diff to a fresh-context review.
disable-model-invocation: true
---

# Implement task

1. **Read.** Read the task, its acceptance criteria and test points, and the repo instructions for the area it touches. For an increment of a saved plan, load the increment and the plan from the place the user names or the repository's tracker config, and check that the state the plan describes still holds. Inspect the entry point, nearby code and tests, and the current worktree. Ask before editing only if an unresolved decision changes the outcome or scope.
2. **Design, then agree test points.** Settle the interface and contract at each boundary the change touches, using `codebase-design` when their shape is in question. Agreeing the test points is that design step, so a test written at one tests a decided design. If the task names no test points, propose and confirm them as in `clarify-task` step 3 before writing code.
3. **Load the language rules.** For Go, load `go-style` and `go-modern` with the project's Go version, and `go-errors`, `go-testing`, `go-concurrency` or `go-design` when the change touches those topics. Load `go-service-architecture` when installed and the project uses its layout. For other languages, the repo's documented conventions and linters are the rules. Where the repo and a skill differ, the repo wins.
4. **Build one behavior at a time.** Write a test at an agreed test point, run it and see it fail for the expected reason, then write the least code that makes it pass, and refactor while the tests stay green. Assert behavior through the test point, with expected values taken from the criteria rather than recomputed the way the code does. Repeat for the next behavior. Skip the test only for a change with no observable behavior (configuration, documentation, a pure rename) and say why. Reuse the project's patterns and keep refactors outside the task out of the diff.
5. **Check.** Run the repo's documented checks for the affected area: typecheck and single test files as you go, the area's full suite at the end. For Go, run `go-gates`. When the change has runtime behavior the checks cannot show, run `verify-change`. Record any check you could not run.
6. **Review.** Run `review-change` on the task diff with the acceptance criteria and the check results. Fix in-scope blockers and rerun the affected checks.

Done when every acceptance criterion is verified by a passing check or the missing evidence is named, the review has no open blocker in scope, and the changes are in the worktree. Commit, push or publish only with separate authorization from the user and according to the repo's rules.

Sources: [Implement](https://www.aihero.dev/skills-implement), [TDD](https://www.aihero.dev/skills-tdd).
