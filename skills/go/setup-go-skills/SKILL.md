---
name: setup-go-skills
description: Configure the go-* skills for one repository and for your machine. Run once per repo. Records the project's lint and test commands and its documented conventions, adds the pointer block that loads the right Go skill, and optionally sets up IDE inspections.
disable-model-invocation: true
---

# Set up the Go skills

Record the settings the Go skills need. Inspect the repository, preview the settings and get confirmation before writing.

## Steps

On first use, fill only missing sections. If only `## IDE` is missing, skip the repository survey. Change existing settings only when requested.

1. **Explore.** Read what exists and assume nothing:
   - `go.mod`: the `go` version, so version-gated idioms stay valid (`go-modern`).
   - Every check the project's CI runs on code, not only lint and tests: read the CI config, whatever runs it (a workflow file, a `cloudbuild*.yml`, a pipeline file), and follow each step into the `Makefile` targets and scripts under `tools/` or `bin/` it calls. A check the project ships itself, such as a repository checker, counts. Record each with the CI file and line. Try each one from the module root and keep the command that works, as it runs, with real paths and no `<placeholder>`. In a monorepo, ask which services to record. One that cannot run here, for lack of a private image or credentials, is recorded as CI only, with the reason. Build, push and deploy steps are not checks. Note whether the project has its own golangci config. Leave out a check `go-gates` already runs, because listing it makes it run twice: gofmt, `go vet`, `go test`, golangci-lint with the project's config, and `go-gates` itself.
   - Whether it generates mocks (mockery or mockgen config, `go:generate` lines) or writes them by hand.
   - Its documented conventions: `AGENTS.md`, `CLAUDE.md`, the contributing guide and the lint config. List each one that contradicts a `go-*` rule or a go-gates check, with the file and line that states it.
   - Which packages are domains, when outside `internal/app/`. Propose them.
   - Whether it uses the `go-service-architecture` layout (`internal/app/*/domain`, `usecase`, `handler`, `internal/bootstrap`).
2. **Propose the repository config.** Show the Go version, the CI checks and sources, the mock strategy and the waivers. A step you cannot classify is listed as unknown and asked about, never guessed. A waiver names a style code (S7) or a linter (gochecknoglobals) and cites the repository file that documents the convention. A preference with no repository source is not a waiver: the `go-*` rule applies. Let the user edit before writing.
3. **Ask about golangci-lint,** only when the project has no golangci config and `~/.config/agent-skills/golangci.yml` does not exist: "Do you have a golangci-lint config for repositories without one? Give a path or URL, or accept the kit's default, which `go-gates golangci-config` prints, as a copy to adjust." Write the copy to that fixed path, never into the repository. Prove it loads with `golangci-lint run -c <file>` on a small module, since `config verify` accepts an unknown linter name, and refuse one that fails.
4. **Ask about the IDE,** only when `~/.config/agent-skills/user.md` has no `## IDE` section: "Do you use a JetBrains IDE with its MCP server enabled?" If yes, suggest `http://127.0.0.1:64342/stream`, JetBrains' default port, and let the user give theirs, shown under Settings, Tools, MCP Server. Check that it answers with an `initialize` JSON-RPC call over HTTP (curl). `go-gates` uses the IDE's MCP tools when the session has them, and falls back to JSON-RPC through `go-gates ide` when it doesn't, as happens when managed settings allow only listed MCP URLs and the server never loads. If no, record `JetBrains MCP: none`, so the question is not asked again and `go-gates` skips the IDE step.
5. **Write only confirmed changes.** For IDE-only setup, write only `## IDE`.
   - The `## Go` section of `~/.config/agent-skills/repos/<owner>-<repo>.md`, keyed by the `origin` remote. Replace the section, keep the rest of the file.
   - The `## IDE` section of `~/.config/agent-skills/user.md`, when the user answered.
   - The pointer block below, in the global instruction file your agent loads in every session, once for every repository. Name that file when you propose it. Replace an existing `go-skills` block in place, never add a second one. Write nothing into the repository: it gets an `AGENTS.md` or `CLAUDE.md` only when the user asks.
6. **Report** which files changed. Rerun this skill when the toolchain, the commands or the conventions change.

## Config sections

Read `references/config-sections.md` for the shape of the `## Go` and `## IDE` sections before writing them.

## The block

```markdown
<!-- go-skills:start -->
## Go skills

Before Go work, check the repository's `## Go` settings and machine's `## IDE` choice. If either is missing, ask the developer to run `setup-go-skills` before continuing. These settings carry across branches and sessions.

- Writing or editing `.go` files: load `go-style`, `go-errors` when creating or handling errors, and `go-modern` for idioms.
- Writing or editing `*_test.go`, fixtures or mocks: load `go-testing`.
- Goroutines, channels, locks or context cancellation: load `go-concurrency`.
- Creating, moving or splitting a package or file: load `go-design`.
- After changes: run `go-gates`, which reads that config itself, before reporting done.
- Review: run `review-change`, which uses `go-review` for Go standards.
<!-- go-skills:end -->
```

Add this line only when the layout was detected or the user asked to adopt it:

```markdown
- This project uses the service layout: load `go-service-architecture` for domain, use case, handler, wiring and HTTP error work.
```

Done when the `## Go` section exists with the real version, every CI check with its source, each one runnable from the module root with no `<placeholder>`, and cited waivers, the global instruction file holds exactly one `go-skills` block with nothing outside its markers changed, and the repository has no new or modified file.
