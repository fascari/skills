---
name: go-gates
description: Run deterministic quality gates on a Go change at zero model cost: gofmt, go vet, the project's lint, golangci-lint, style greps, scoped tests and optional IDE inspections. Load after writing or editing Go code, before reporting done, and before a review.
---

# Go gates

Commands decide pass or fail. A model verdict never replaces a build, a vet run, a lint run or a test. Run the gates after every change, repair what fails, and run them again.

## Run

Read the `## Go` section of `~/.config/agent-skills/repos/<owner>-<repo>.md` first (written by `setup-go-skills`). Pass each CI check it lists that runs locally as `--repo-lint`, each one that only runs in CI as `--ci-only`, its CI files as `--ci-source` with `--config-date`, and its waivers as `--waive`. What the project's CI catches, these gates catch too, and the rules here come on top. The project wins only where it recorded a convention.

```bash
bash <skill-dir>/scripts/check.sh --repo-lint "<ci check>" --repo-lint "<ci check>" --ci-only "<name>" --ci-source <ci file> --config-date <Updated> --waive "<codes and linters>"
bash <skill-dir>/scripts/check.sh --base main --race
bash <skill-dir>/scripts/check.sh --root <worktree at the PR head> --base origin/main --added-only   # a pull request
bash <skill-dir>/scripts/check.sh --all --integration
```

Run it from the module root or pass `--root`. Exit 0 means no gate failed, 1 that one did, and 2 a usage error such as an unknown `--base` ref, where no gate ran. Treat 2 as not checked, never as a pass. Without a config, run without those flags and suggest the `setup-go-skills` skill. A CI check marked NOT RUN, or a WARN that a CI file changed after the config was recorded, goes in the report, and nothing is called done on a check that did not run.

| Gate | What it runs | Pass when |
|---|---|---|
| format | `gofmt -l` on changed files | no file listed |
| vet | `go vet` on changed packages | exit 0 |
| project checks | each `--repo-lint` command, the ones the project's CI runs. `--ci-only` ones print NOT RUN | exit 0 for each |
| golangci-lint | the project's golangci config, else the user's `~/.config/agent-skills/golangci.yml`, else the kit's `golangci.example.yml`, never golangci's bare defaults. The output names which. Only findings on added or edited lines unless `--all` | exit 0 |
| style greps | `scripts/style-greps.sh` | no HARD finding |
| tests | `go test -count=1` on changed packages, `-race` and `-tags integration` on request | exit 0 |

A waiver turns only the listed style code or linter, or `golangci-lint` for the whole gate, into a warning. Everything else that fails is a failure, including rules the project never addressed. Waive only what the config records. Never waive on your own judgment during a task.

## IDE inspections

When the `## IDE` section of `~/.config/agent-skills/user.md` names a JetBrains MCP server and the IDE has the changed code open (never in a pull request review of another branch), read `references/ide.md` and run the inspection on every changed file. Report the step as skipped only as that reference says.

## Style greps

`style-greps.sh` reports `HARD` findings (they fail the gate) and `WARN` findings (advisory, read each hit).

| Code | Level | Finds |
|---|---|---|
| S2 | HARD | `export_test.go` or `_internal_test.go` |
| S3 | HARD | testify `assert.` calls in tests |
| S6 | HARD | single-line table rows |
| S7 | HARD, WARN | hand-written fake, stub or mock structs. HARD when the project configures mockery or mockgen |
| S13 | HARD | a function or closure body on its signature line |
| S15 | HARD | `append(append(...))` on Go 1.22 or later |
| S17 | HARD | a literal with several fields on one line |
| S5 | WARN | `time.Now` in a test |
| S9, S10 | WARN | ticket ids in test names, bare integer keys |
| S11 | WARN | package doc comments |
| S12 | WARN | other legacy idioms, confirm `go.mod` allows the replacement |
| S18 | WARN | a goroutine (`go func`, `wg.Go`, `g.Go`) outside package main with no `recover()` in its body or in a same-package function it calls |

## Lint configuration

Read `references/golangci-config.md` for which golangci config applies and what the kit default encodes. File names, exits outside `main`, pointer helpers, background contexts and `time.Sleep` in tests are checked there, not by style greps.

## Reporting

State the result of each gate, quote the first failing lines, and say which gates were skipped and why. A skipped gate is not a pass. Each gate prints at most 40 lines, and the summary names the log file with the full output. Read it before reporting a count.

## Repair loop

Repair only on a branch that is not the default branch (see `implement-task` step 1), and on the default branch stop and say so. Fix the failure, rerun the same gate, then the rest. The exception is a golangci finding under a user or kit config, which the project's CI does not enforce: keep working, then list each such finding at the end and let the user decide whether to apply it. Never fix or waive one on your own. A gate that still fails after two repairs goes to the user with its output, not into a third attempt.

A check that matched no files proves nothing. If a script targets paths the project does not have, report that instead of PASS.

Done when every gate reports PASS or an explained SKIPPED, no CI check is left unreported as not run, the IDE inspections ran or were reported as skipped, and no failure was set aside without a recorded waiver or the user's decision on a listed golangci finding.

For a service in the layered layout, also run the conformance gate of `go-service-architecture`.
