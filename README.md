# skills

Agent skills for software engineering: a language-agnostic task flow, from an unclear ticket to a reviewed commit, plus Go rules and an installer for Claude Code, Codex CLI, GitHub Copilot and OpenCode.

The skills are small on purpose. Each description is at most 300 characters and is the only thing always in context. The body loads when the task needs it, and the long reference material loads only when a step points to it. Everything a command can check (formatting, vet, lint, style greps, tests) runs as a script at zero model cost, so the model spends tokens on judgment only.

Documentation: [felipeascari.dev/skills](https://felipeascari.dev/skills/).

New here? Install, then run `/which-skill` and describe what you want to do.

## Skills

Skills split by who can start them. **You invoke** a skill by typing it (`/name`, or `@name` in OpenCode), and these orchestrate work or act outside the session. **The agent can also load** the others on its own when the task fits, and they hold the reusable rules.

### Task flow

You invoke:

- [`which-skill`](skills/engineering/which-skill/SKILL.md): start here when unsure. Names the skill or flow for your situation and stops.
- [`clarify-task`](skills/engineering/clarify-task/SKILL.md): resolve the decisions that block an ambiguous task, including the test points.
- [`plan-delivery`](skills/engineering/plan-delivery/SKILL.md): split agreed work that spans sessions into verifiable increments.
- [`implement-task`](skills/engineering/implement-task/SKILL.md): build a clear ticket test-first, run the repo's checks and hand the diff to review.
- [`committing-changes`](skills/general/committing-changes/SKILL.md): group changes into commits and commit after you approve the plan.
- [`creating-pull-request`](skills/general/creating-pull-request/SKILL.md): open a pull request that matches the repo's template, after you approve the plan.

The agent can also load:

- [`verify-change`](skills/engineering/verify-change/SKILL.md): run the change against the real local stack and report PASS or FAIL with evidence.
- [`review-change`](skills/engineering/review-change/SKILL.md): review a diff on two axes, requirements and standards, in fresh contexts.
- [`codebase-design`](skills/engineering/codebase-design/SKILL.md): design modules and interfaces when writing or changing code.
- [`remove-ai-tells`](skills/general/remove-ai-tells/SKILL.md): strip AI writing marks from a draft before publishing it.

### Go

You invoke:

- [`setup-go-skills`](skills/go/setup-go-skills/SKILL.md): once per Go repo, adds a pointer block to `AGENTS.md` or `CLAUDE.md`.

The agent can also load:

- [`go-style`](skills/go/go-style/SKILL.md): naming, control flow, interfaces, values, signatures and comments.
- [`go-testing`](skills/go/go-testing/SKILL.md): test naming, table-driven tests, assertions, mocks, fixtures, integration and e2e.
- [`go-errors`](skills/go/go-errors/SKILL.md): creating, wrapping and handling errors, and narrowing external numbers.
- [`go-concurrency`](skills/go/go-concurrency/SKILL.md): goroutines, channels, mutexes, context and the race detector.
- [`go-modern`](skills/go/go-modern/SKILL.md): the newest idiom the project's Go version allows.
- [`go-design`](skills/go/go-design/SKILL.md): package and file boundaries and dependency direction.
- [`go-gates`](skills/go/go-gates/SKILL.md): format, vet, lint, style greps and tests at zero model cost.
- [`go-review`](skills/go/go-review/SKILL.md): the Go standards pass inside `review-change`.
- [`go-service-architecture`](skills/go/go-service-architecture/SKILL.md): opt-in, a layered HTTP service layout. Not installed by default. Name it to install it.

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

Not sure where to start? Run `/which-skill` (`@which-skill` in OpenCode) and describe the situation. It names the skill to run next and stops.

Once you know the flow, pick the entry point by how much you already know about the task. Invoke `implement-task` with a clear ticket, `clarify-task` when the expected behavior is still open, and `plan-delivery` when the work spans several sessions. Each run ends in `review-change`, and nothing is committed until you run `committing-changes`.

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

- One responsibility per skill. A skill you invoke may load skills the agent can load, never another skill you invoke, so a flow never starts a second flow on its own.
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
