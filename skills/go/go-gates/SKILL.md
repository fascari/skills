---
name: go-gates
description: Run deterministic quality gates on a Go change at zero model cost: gofmt, go vet, golangci-lint, style greps and scoped tests. Load after writing or editing Go code, before reporting done, and before a review.
---

# Go gates

Commands decide pass or fail. A model verdict never replaces a build, a vet run, a lint run or a test. Run the gates after every change, repair what fails, and run them again.

## Run

```bash
bash <skill-dir>/scripts/check.sh            # packages changed against HEAD
bash <skill-dir>/scripts/check.sh --base main --race
bash <skill-dir>/scripts/check.sh --all --integration
```

Run it from the module root or pass `--root`. Exit 0 means no gate failed.

| Gate | What it runs | Pass when |
|---|---|---|
| format | `gofmt -l` on changed files | no file listed |
| vet | `go vet` on changed packages | exit 0 |
| lint | `golangci-lint run` on changed packages, using the project's config | exit 0 |
| style greps | `scripts/style-greps.sh` | no HARD finding |
| tests | `go test -count=1` on changed packages, `-race` and `-tags integration` on request | exit 0 |

The project's own commands win. If the Makefile or CI runs a different lint or test command, run that as well and treat its result as the gate.

## Style greps

`style-greps.sh` reports `HARD` findings (they fail the gate) and `WARN` findings (advisory, read each hit).

| Code | Level | Finds |
|---|---|---|
| S1 | HARD | underscore in a file name other than `_test.go` |
| S2 | HARD | `export_test.go` or `_internal_test.go` |
| S3 | HARD | testify `assert.` calls in tests |
| S6 | HARD | single-line table rows |
| S7 | HARD | hand-written fake, stub or mock structs |
| S8 | HARD | `os.Exit` or `log.Fatal` outside package main |
| S4, S5 | WARN | `time.Sleep` in a unit test, `time.Now` in a test |
| S9, S10 | WARN | ticket ids in test names, bare integer keys |
| S11 | WARN | package doc comments |
| S12 | WARN | legacy idioms, confirm `go.mod` allows the replacement |
| S13 | WARN | bodies collapsed onto the signature line, may also match struct literals |

## Lint configuration

`golangci.example.yml` encodes the rules a linter can enforce (`errorlint`, `forcetypeassert`, `gosec` G115, `predeclared`, `revive`, `testifylint`, `thelper`, `gofumpt`). Copy it to the project when none exists. Prefer enforcing a rule here to repeating it in a prompt.

## Reporting

State the result of each gate, quote the first failing lines, and say which gates were skipped and why. A skipped gate is not a pass. If `golangci-lint` is missing, say so.

## Repair loop

Fix the failure, rerun the same gate, then the rest. A gate that still fails after two repairs goes to the user with its output, not into a third attempt.

A check that matched no files proves nothing. If a script targets paths the project does not have, report that instead of PASS.

Done when every gate reports PASS or an explained SKIPPED.

For a service in the layered layout, also run the conformance gate of `go-service-architecture`.
