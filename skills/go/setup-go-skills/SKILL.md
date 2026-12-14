---
name: setup-go-skills
description: Configure the go-* skills for one repository and for your machine. Run once per repo. Records the project's lint and test commands and its documented conventions, adds the pointer block that loads the right Go skill, and optionally sets up IDE inspections.
disable-model-invocation: true
---

# Set up the Go skills

The `go-*` skills fire from their descriptions, but a description is a weak pointer for rules you want applied every time. This skill records what the skills need to know about the repository and points the agent at them. Explore, show what you found, confirm, then write.

## Steps

1. **Explore.** Read what exists and assume nothing:
   - `go.mod`: the `go` version, so version-gated idioms stay valid (`go-modern`).
   - The project's real lint and test commands, the ones its CI runs: `Makefile` targets, scripts under `tools/` or `bin/`, and the CI config, whatever runs it (a workflow file, a `cloudbuild*.yml`, a pipeline file). Note whether it has its own golangci config. When the lint command is golangci-lint with that config, leave `Lint` empty, because `go-gates` already runs it.
   - Whether it generates mocks (mockery or mockgen config, `go:generate` lines) or writes them by hand.
   - Its documented conventions: `AGENTS.md`, `CLAUDE.md`, the contributing guide and the lint config. List each one that contradicts a `go-*` rule or a go-gates check, with the file and line that states it.
   - Whether its instruction files belong to a team (a `CODEOWNERS` entry or a shared review rule), and whether it uses the `go-service-architecture` layout (`internal/app/*/domain`, `usecase`, `handler`, `internal/bootstrap`).
2. **Propose the repository config.** Show the Go version, the lint and test commands, the mock strategy and the waivers. A waiver names a style code (S7) or a linter (gochecknoglobals) and cites the repository file that documents the convention. A preference with no repository source is not a waiver: the `go-*` rule applies. Let the user edit before writing.
3. **Ask about the IDE,** only when `~/.config/agent-skills/user.md` has no `## IDE` section: "Do you use a JetBrains IDE with its MCP server enabled?" If yes, suggest `http://127.0.0.1:64342/stream`, JetBrains' default port, and let the user give theirs, shown under Settings, Tools, MCP Server. Check that it answers with an `initialize` JSON-RPC call over HTTP (curl). `go-gates` uses the IDE's MCP tools when the session has them, and falls back to JSON-RPC through `scripts/ide-problems.sh` when it doesn't, as happens when managed settings allow only listed MCP URLs and the server never loads. If no, record `JetBrains MCP: none`, so the question is not asked again and `go-gates` skips the IDE step.
4. **Write.**
   - The `## Go` section of `~/.config/agent-skills/repos/<owner>-<repo>.md`, keyed by the `origin` remote. Replace the section, keep the rest of the file.
   - The `## IDE` section of `~/.config/agent-skills/user.md`, when the user answered.
   - The pointer block below. In a repository the user owns, put it in `CLAUDE.md` if it exists, else `AGENTS.md`, and ask which to create when neither exists. In a repository whose instruction files belong to a team, put it in the user's global instruction file instead, once for every repository. Replace an existing `go-skills` block in place, never add a second one.
5. **Report** which files changed. Rerun this skill when the toolchain, the commands or the conventions change.

## Repository config section

```markdown
## Go
Go version: <from go.mod>
Lint: <the project's lint command, run from the module root>
Test: <the project's test command>
golangci config: <project | none, so go-gates uses the kit config>
Mocks: <generated with mockery or mockgen | written by hand>
Waivers:
- <S7 or a linter name>: <the convention>, per <file:line>
Updated: <date>
```

## IDE section

```markdown
## IDE
JetBrains MCP: <http://127.0.0.1:<port>/stream | none>
Access: MCP when the session has the tools, else JSON-RPC over HTTP through go-gates' scripts/ide-problems.sh
Inspections: get_file_problems with errorsOnly false on each changed file
Updated: <date>
```

## The block

```markdown
<!-- go-skills:start -->
## Go skills

Before writing Go, read the `## Go` section of `~/.config/agent-skills/repos/<owner>-<repo>.md` (owner and repo from the `origin` remote) for the Go version, the project's commands and its waivers. When it is missing, run `setup-go-skills` first.

- Writing or editing `.go` files: load `go-style`, `go-errors` when creating or handling errors, and `go-modern` for idioms.
- Writing or editing `*_test.go`, fixtures or mocks: load `go-testing`.
- Goroutines, channels, locks or context cancellation: load `go-concurrency`.
- Creating, moving or splitting a package or file: load `go-design`.
- After changes: run `go-gates` with the config's lint command and waivers before reporting done.
- Review: run `review-change`, which uses `go-review` for Go standards.
<!-- go-skills:end -->
```

Add this line only when the layout was detected or the user asked to adopt it:

```markdown
- This project uses the service layout: load `go-service-architecture` for domain, use case, handler, wiring and HTTP error work.
```

Done when the `## Go` section exists with the real version, commands and cited waivers, the instruction file holds exactly one `go-skills` block, and nothing outside its markers changed.
