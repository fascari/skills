---
name: setup-go-skills
description: Configure a repository for the go-* skills. Run once per repo. It writes a short pointer block into AGENTS.md or CLAUDE.md so the agent loads the right Go skill for each kind of change.
disable-model-invocation: true
---

# Set up the Go skills

The `go-*` skills fire from their descriptions, but a description is a weak pointer for rules you want applied every time. This skill adds a strong pointer to the repository's always-loaded instruction file and records the facts the skills need.

This is a prompt-driven setup. Explore, show what you found, confirm, then write.

## Steps

1. **Explore.** Read what exists, assume nothing:
   - `go.mod`: the `go` version, so version-gated idioms stay valid (`go-modern`).
   - `AGENTS.md` and `CLAUDE.md` at the repo root, and any existing `## Go skills` block.
   - The project's real check commands: `Makefile` targets, CI config, `.golangci.yml`.
   - Whether the project uses the service layout in `go-service-architecture` (`internal/app/*/domain`, `usecase`, `handler`, `internal/bootstrap`).
2. **Present.** Summarize findings and the block you propose. Mention the Go version and the check command you found.
3. **Confirm.** Let the user edit the block before writing.
4. **Write.** Edit `CLAUDE.md` if it exists, else `AGENTS.md` if it exists. If neither exists, ask which to create. Never create one when the other exists. If a `<!-- go-skills:start -->` block exists, replace its contents in place instead of appending a second one.
5. **Report.** Say which file changed and how to rerun this skill (only needed when the toolchain or layout changes).

## The block

```markdown
<!-- go-skills:start -->
## Go skills

Go version: <from go.mod>. Check command: <the project's real command>.

- Writing or editing `.go` files: load `go-style`; load `go-errors` when creating or handling errors; load `go-modern` for idioms.
- Writing or editing `*_test.go`, fixtures or mocks: load `go-testing`.
- Goroutines, channels, locks or context cancellation: load `go-concurrency`.
- Adding, moving or splitting packages or files: load `go-design`.
- After changes: run the `go-gates` check before reporting done.
- Review: run `review-change`; it uses `go-review` for Go standards.
<!-- go-skills:end -->
```

Add this line only when the layout was detected or the user asked to adopt it:

```markdown
- This project uses the service layout: load `go-service-architecture` for domain, use case, handler, wiring and HTTP error work.
```

Done when the instruction file holds exactly one `go-skills` block with the real Go version and check command, and nothing outside the markers changed.
