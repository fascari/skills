# skills

Agent skills for software engineering, with a Go set first, plus an installer for Claude Code, Codex CLI, GitHub Copilot and OpenCode.

The skills are small on purpose. Each description is at most 300 characters and is the only thing always in context. The body loads when the task needs it, and the long reference material loads only when a step points to it. Everything a command can check (formatting, vet, lint, style greps, tests) runs as a script at zero model cost, so the model spends tokens on judgment only.

## Skills

| Skill | Load it when |
|---|---|
| `go-style` | writing or editing Go: naming, control flow, interfaces, values, signatures, comments |
| `go-testing` | writing or reviewing tests: naming, table-driven tests, assertions, mocks, fixtures, integration and e2e |
| `go-errors` | creating, wrapping or handling errors, and narrowing external numbers |
| `go-concurrency` | goroutines, channels, mutexes, context, the race detector |
| `go-modern` | replacing legacy idioms with what the project's Go version allows |
| `go-design` | package and file boundaries, naming packages, dependency direction |
| `go-gates` | running format, vet, lint, style greps and tests on a change |
| `go-review` | the Go standards pass inside `review-change`, or a Go-only review |
| `setup-go-skills` | once per repo; you invoke it, the agent never does |
| `go-service-architecture` | opt-in: a layered HTTP service layout, only where the project uses it |
| `codebase-design` | language-agnostic module and interface design |
| `clarify-task` | resolve decisions that block an ambiguous task |
| `plan-delivery` | plan and split work that spans multiple sessions |
| `implement-task` | implement a clear ticket or accepted plan with the project's checks |
| `verify-change` | run the change against the real local stack and report PASS or FAIL with evidence |
| `review-change` | review a diff against the task and the project's standards |
| `committing-changes` | group changes into logical commits and commit after you approve the plan |
| `creating-pull-request` | open a PR that matches the repo's template and length, after you approve the plan |
| `remove-ai-tells` | strip AI writing marks (stock words, em dashes, emojis, chatbot phrasing) from a draft |

`go-service-architecture` is not installed by default because it prescribes one specific layout. Name it to install it.

## Install

The installer needs Node 22.12 or newer. It is not published to npm; run it straight from GitHub:

```bash
npx github:fascari/skills add
```

On a terminal this opens an interactive prompt: pick the tools, the scope and the skills, review the plan, confirm. Without a terminal, pass flags:

```bash
npx github:fascari/skills add --provider claude,codex
npx github:fascari/skills add --provider claude --skill 'go-*'
npx github:fascari/skills add --provider claude --skill go-service-architecture
npx github:fascari/skills add --provider copilot --scope project --dry-run
```

There is deliberately no default provider. You choose which tools get touched, and `--all-providers` is an explicit opt-in.

In a Go project, you can run `/setup-go-skills` once to add a short pointer block
to `AGENTS.md` or `CLAUDE.md` so the agent loads the right Go skill for each
kind of change.

### Other installers

The layout (`skills/<group>/<name>/SKILL.md`) also works with generic installers such as `npx skills add fascari/skills`. Those copy only skill folders. Check that the scripts in `go-gates` and `go-service-architecture` kept their executable bit, or run them with `bash`.

## Start a task

Pick the entry point by how much you already know about the task. Invoke `implement-task` with a clear ticket, `clarify-task` when the expected behavior is still open, and `plan-delivery` when the work spans several sessions. Each run ends in `review-change`, and nothing is committed until you do it.

The flow needs no per-repo setup or tracker. It follows the project's own rules and checks in any language, and adds the `go-*` skills when the change is in Go. [The task flow](docs/flow.md) shows how the steps connect.

## Commands

```
add      install skills
update   refresh installed skills from this source
remove   remove skills this installer installed
list     show the catalog, or what is installed for a provider
doctor   find missing, edited or duplicated installs
```

| Provider | User scope | Project scope |
|---|---|---|
| Claude Code | `~/.claude/skills` | `.claude/skills` |
| Codex CLI | `~/.agents/skills` | `.agents/skills` |
| GitHub Copilot | `~/.copilot/skills` | `.agents/skills` |
| OpenCode | `~/.config/opencode/skills` | `.agents/skills` |

What the installer guarantees:

- **One copy per directory.** Providers that share a directory are written once. OpenCode also scans the Claude Code and Codex directories and keeps one definition per skill id, so selecting it together with either of those skips its own copy. That avoids an older copy shadowing a newer one.
- **Your edits are safe.** Every install records a content hash. `update` and `remove` leave a skill you edited alone unless you pass `--force`.
- **Nothing foreign is overwritten.** A skill directory it did not create is skipped.
- **Always a copy.** Skills are copied into the provider directory, so they do not depend on the checkout or the `npx` cache. `update` refreshes the copies, and a link left by an older version becomes a copy.
- **Dry run.** `--dry-run` shows what would change and writes nothing.

## How the skills are built

- One responsibility per skill. `setup-go-skills`, `clarify-task`, `plan-delivery`, `implement-task`, `committing-changes` and `creating-pull-request` are user-invoked. The other skills are reachable by the agent.
- Rules a linter can enforce live in `go-gates` and in `golangci.example.yml`, not in prompts.
- Review can use a generic reviewer in a fresh context where the provider and the user's instructions allow it. The repository defines no custom agents.

## Development

```bash
npm install
npm run check      # skill lint, catalog check, scrub gate and tests
```

| Script | Does |
|---|---|
| `npm run lint` | checks every skill: frontmatter, name matches directory, description length, size caps, every reference linked, scripts executable, prose hygiene |
| `npm run catalog` | regenerates `catalog.json` from the skills tree |
| `npm run scrub` | fails if any file mentions a term on a private blocklist |
| `npm test` | installer, gates, graders and repository checks |

Live evals, which drive a real agent with and without the skills, are described in [`evals/README.md`](evals/README.md).

### Contributing rules

- This repository is public. Never reference an employer, a company, a product or an internal project, in text, examples, comments or paths. Use invented neutral domains.
- Keep a skill's description at most 300 characters and its `SKILL.md` at most 6 KB. Put material only some tasks need in `references/` and point to it with the condition.
- State rules positively and end each procedure with a checkable completion criterion.
- Run `npm run check` before opening a pull request.

## Sources and license

The rules paraphrase published guides and books. See [`ATTRIBUTION.md`](ATTRIBUTION.md). Released under the [MIT License](LICENSE).
