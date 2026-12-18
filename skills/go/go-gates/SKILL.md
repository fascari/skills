---
name: go-gates
description: Run deterministic quality gates on a Go change at zero model cost: gofmt, go vet, the project's checks, golangci-lint, style rules, scoped tests and optional IDE inspections. Load after writing or editing Go code, before reporting done, and before a review.
---

# Go gates

Commands decide pass or fail. A model verdict never replaces a build, a vet run, a lint run or a test. Run the gates after every change, repair what fails, and run them again.

## Run

[go-gates](https://github.com/fascari/go-gates) below stands for `go run github.com/fascari/go-gates/cmd/go-gates@v0.1.1`, which needs Go and, the first time, network or a module cache. An installed `go-gates` of that version works the same. It reads the project's recorded checks, CI files and waivers itself, from the repo config that `setup-go-skills` wrote, and its first output line names the file it used. Pass no check flags. What the project's CI catches, these gates catch too, and the rules here come on top. The project wins only where it recorded a convention.

```bash
go-gates check --base main --race
go-gates check --root <worktree at the PR head> --base origin/main --added-only   # a pull request
go-gates check --all --integration
```

Run it from the module root or pass `--root`. Exit 0 means no gate failed, 1 that one did, and 2 a usage error such as an unknown `--base` ref, where no gate ran. Treat 2 as not checked, never as a pass. Through `go run`, every nonzero exit prints `exit status N` on stderr and exits 1, so read that line. When `go run` fails before the tool starts, for lack of network or cache, report every gate as not run with the error. When the first line says `config: none`, say so in the report and suggest the `setup-go-skills` skill. A CI check marked NOT RUN, or a WARN that a CI file changed after the config was recorded, goes in the report, and nothing is called done on a check that did not run.

| Gate | What it runs | Pass when |
|---|---|---|
| format | `gofmt -l` on changed files | no file listed |
| vet | `go vet` on changed packages | exit 0 |
| project checks | each CI check the config lists that runs here. CI-only ones print NOT RUN | exit 0 for each |
| golangci-lint | the project's golangci config, else the user's `~/.config/agent-skills/golangci.yml`, else the kit's default, never golangci's bare defaults. The output names which. Only findings on added or edited lines unless `--all` | exit 0 |
| style rules | the table below | no HARD finding |
| tests | `go test -count=1` on changed packages, `-race` and `-tags integration` on request | exit 0 |

A waiver turns only the listed style code or linter, or `golangci-lint` for the whole gate, into a warning. Everything else that fails is a failure, including rules the project never addressed. Waive only what the config records. Never waive on your own judgment during a task.

## IDE inspections

When the `## IDE` section of `~/.config/agent-skills/user.md` names a JetBrains MCP server and the IDE has the changed code open (never in a pull request review of another branch), read `references/ide.md` and run the inspection on every changed file. Report the step as skipped only as that reference says.

## Style rules

`HARD` findings fail the gate and `WARN` findings are advisory, so read each one. Every finding prints in full.

| Code | Level | Finds |
|---|---|---|
| S1 | HARD | a file name with an underscore, other than `_test.go` and platform suffixes |
| S2 | HARD | `export_test.go` or `_internal_test.go` |
| S3 | HARD | testify `assert.` calls in tests |
| S6 | HARD | single-line table rows |
| S7 | HARD, WARN | hand-written fake, stub or mock structs. HARD when the project configures mockery or mockgen |
| S8 | HARD | `os.Exit` or `log.Fatal` outside package main |
| S13 | HARD | a function or closure body on its signature line |
| S15 | HARD | `append(append(...))` on Go 1.22 or later |
| S17 | HARD | a literal with several fields on one line |
| S5 | WARN | `time.Now` in a test |
| S9, S10 | WARN | ticket ids in test names, bare integer keys |
| S11 | WARN | package doc comments |
| S18 | WARN | a goroutine (`go func`, `wg.Go`, `g.Go`) outside package main with no `recover()` in its body or in a same-package function it calls |

## Lint configuration

Read `references/golangci-config.md` for which golangci config applies and what the kit default encodes. Pointer helpers, background contexts and `time.Sleep` in tests are checked there, not by the style rules.

## Reporting

State the result of each gate, quote the first failing lines, and say which gates were skipped and why. A skipped gate is not a pass. Gates other than the style rules print at most 40 lines, and the summary names the log file with the full output. Read it before reporting a count.

## Repair loop

Repair only on a branch that is not the default branch (see `implement-task` step 1), and on the default branch stop and say so. Fix the failure, rerun the same gate, then the rest. The exception is a golangci finding under a user or kit config, which the project's CI does not enforce: keep working, then list each such finding at the end and let the user decide whether to apply it. Never fix or waive one on your own. A gate that still fails after two repairs goes to the user with its output, not into a third attempt.

A check that matched no files proves nothing. If a check targets paths the project does not have, report that instead of PASS.

Done when every gate reports PASS or an explained SKIPPED, no CI check is left unreported as not run, the IDE inspections ran or were reported as skipped, and no failure was set aside without a recorded waiver or the user's decision on a listed golangci finding.

For a service in the layered layout, also run `go-gates arch <repo-root>` as `go-service-architecture` says.
