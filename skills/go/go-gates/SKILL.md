---
name: go-gates
description: Run deterministic quality gates on a Go change at zero model cost: gofmt, go vet, the project's lint, golangci-lint, style greps, scoped tests and optional IDE inspections. Load after writing or editing Go code, before reporting done, and before a review.
---

# Go gates

Commands decide pass or fail. A model verdict never replaces a build, a vet run, a lint run or a test. Run the gates after every change, repair what fails, and run them again.

## Run

Read the `## Go` section of `~/.config/agent-skills/repos/<owner>-<repo>.md` first (written by `setup-go-skills`). Pass its lint command and its waivers, so both the project's rules and these rules apply and the project wins only where it recorded a convention.

```bash
bash <skill-dir>/scripts/check.sh --repo-lint "<lint command>" --waive "<codes and linters>"
bash <skill-dir>/scripts/check.sh --base main --race
bash <skill-dir>/scripts/check.sh --base origin/main --added-only   # a pull request: findings on added lines only
bash <skill-dir>/scripts/check.sh --all --integration
```

Run it from the module root or pass `--root`. Exit 0 means no gate failed, 1 that one did, and 2 a usage error such as an unknown `--base` ref, where no gate ran. Treat 2 as not checked, never as a pass. Without a config, run without the two flags and suggest `/setup-go-skills`.

| Gate | What it runs | Pass when |
|---|---|---|
| format | `gofmt -l` on changed files | no file listed |
| vet | `go vet` on changed packages | exit 0 |
| project lint | the command from `--repo-lint`, the one the project's CI runs | exit 0 |
| golangci-lint | the project's golangci config, or `golangci.example.yml` when it has none, never golangci's bare defaults | exit 0 |
| style greps | `scripts/style-greps.sh` | no HARD finding |
| tests | `go test -count=1` on changed packages, `-race` and `-tags integration` on request | exit 0 |

A waiver turns only the listed style code or linter, or `golangci-lint` for the whole gate, into a warning. Everything else that fails is a failure, including rules the project never addressed. Waive only what the config records. Never waive on your own judgment during a task.

## IDE inspections

When the `## IDE` section of `~/.config/agent-skills/user.md` names a JetBrains MCP server and the IDE has the changed code open (never in a pull request review of another branch), run `get_file_problems` with `errorsOnly: false` on every changed file and treat each warning as a finding. `lint_files` drops findings below warning level, so it does not replace this.

Reach the IDE in this order:

1. **Through MCP,** when the session has the IDE's tools.
2. **Through JSON-RPC over HTTP,** when it doesn't, if the server answers. Managed Claude Code settings can allow only listed MCP URLs, so the IDE server may be registered yet never load into the session, while its URL still answers plain HTTP. A missing tool is therefore no reason to skip. `scripts/ide-problems.sh` runs the inspection this way:

```bash
bash <skill-dir>/scripts/ide-problems.sh --url <url from the config> --project <repo root> <changed files>
```

Its exit 0 means every file is clean, 1 that a file has a problem, and 2 that the IDE could not be reached, which is a skip, never a pass. Report the step as skipped only without the config, when it says `JetBrains MCP: none`, or when neither MCP nor JSON-RPC reaches the IDE.

## Style greps

`style-greps.sh` reports `HARD` findings (they fail the gate) and `WARN` findings (advisory, read each hit).

| Code | Level | Finds |
|---|---|---|
| S1 | HARD | underscore in a file name other than `_test.go` |
| S2 | HARD | `export_test.go` or `_internal_test.go` |
| S3 | HARD | testify `assert.` calls in tests |
| S6 | HARD | single-line table rows |
| S7 | HARD, WARN | hand-written fake, stub or mock structs. HARD when the project configures mockery or mockgen |
| S8 | HARD | `os.Exit` or `log.Fatal` outside package main |
| S13 | HARD | a function or closure body on its signature line |
| S14 | HARD | a pointer helper such as `ptr(v)` on Go 1.26 or later |
| S15 | HARD | `append(append(...))` on Go 1.22 or later |
| S16 | HARD | `context.Background()` or `context.TODO()` in a test on Go 1.24 or later |
| S17 | HARD | a literal with several fields on one line |
| S4, S5 | WARN | `time.Sleep` in a unit test, `time.Now` in a test |
| S9, S10 | WARN | ticket ids in test names, bare integer keys |
| S11 | WARN | package doc comments |
| S12 | WARN | other legacy idioms, confirm `go.mod` allows the replacement |

## Lint configuration

`golangci.example.yml` encodes the rules a linter can enforce: `errorlint`, `forcetypeassert`, `gochecknoinits`, `gochecknoglobals`, `gosec` G115, `predeclared`, `revive` with its defaults plus `use-any`, `testifylint`, `thelper`, `gofumpt` and `gci` import groups. Copy it to the project when none exists. Prefer enforcing a rule here to repeating it in a prompt.

## Reporting

State the result of each gate, quote the first failing lines, and say which gates were skipped and why. A skipped gate is not a pass. Each gate prints at most 40 lines, and the summary names the log file with the full output. Read it before reporting a count.

## Repair loop

Fix the failure, rerun the same gate, then the rest. A gate that still fails after two repairs goes to the user with its output, not into a third attempt.

A check that matched no files proves nothing. If a script targets paths the project does not have, report that instead of PASS.

Done when every gate reports PASS or an explained SKIPPED, the IDE inspections ran or were reported as skipped, and no failure was set aside without a recorded waiver.

For a service in the layered layout, also run the conformance gate of `go-service-architecture`.
