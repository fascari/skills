# Go

The Go skills apply the rules of Go code on top of the [task flow](flow.md). The agent loads each one when the work fits, so you do not invoke them.

| Skill | What it covers |
|---|---|
| `go-style` | the house preferences, each with a bad and a good example |
| `go-errors`, `go-modern` | error handling and current idioms |
| `go-testing` | table tests, mocks, fixtures and what to test |
| `go-concurrency` | goroutines, channels, locks and cancellation |
| `go-design` | packages, files and dependency direction |
| `go-gates` | deterministic checks to run before reporting done |
| `go-review` | a standards review, structure first, with evidence for each rule |
| `go-service-architecture` | the layered service layout. It is opt-in: install it by name with `--skill go-service-architecture` |

## Set up a Go repository

Invoke `setup-go-skills` once per repository. It reads the Go version, the checks your CI runs and your conventions, then records them so the agent loads the right skill for each change.

## How `go-gates` runs

The checks behind the `go-gates` skill (format, vet, lint, style rules, tests and the service layout check) live in a separate project, [go-gates](https://github.com/fascari/go-gates). The skills use an installed `go-gates`, else `go run github.com/fascari/go-gates/cmd/go-gates@latest`, so installing it is optional.

- You need Go on your machine, and network access or a warm module cache the first time.
- When that run fails, the skill reports the checks as not run, never as passed.
- `golangci-lint` is optional. Without it the lint check is skipped.
- The pinned version is written in `skills/go/go-gates/SKILL.md`, and nowhere else.

In a repository that is not Go, none of this applies: the Go skills are not loaded and nothing calls go-gates.
