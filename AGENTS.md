# AGENTS.md

Agent skills for software engineering (Go first) and the installer that distributes them. The repository is public.

## Hard rules

- Never reference an employer, a company, a product or an internal project anywhere: text, examples, comments, file names, commit messages. Use invented neutral domains (a library: Book, Member, Loan) and the module path `example.com/app`.
- Never commit, push or open a pull request unless the user invokes the commit skill. Report what changed and stop.
- Never write the private blocklist into a tracked file. It lives in `.scrub-terms` (gitignored), in `SCRUB_TERMS`, or in `~/.config/skills-scrub/terms`.

## Layout

```
skills/<group>/<name>/SKILL.md   one skill, optional references/ and scripts/
catalog.json                     generated: npm run catalog
src/, bin/                       the installer
hooks/                           what the installer writes for a provider with no command hook
scripts/                         lint, catalog and scrub
tests/                           node:test suites
evals/                           graders, fixtures and a live runner
```

## Writing a skill

- Frontmatter has exactly `name` (equal to the directory) and `description`, plus `disable-model-invocation: true` only for a skill the user must invoke. The frontmatter is the only source: the installer writes Codex's `agents/openai.yaml` for a Codex target, so do not add one to a skill.
- Description at most 300 characters. It says what the skill is and when to load it, front-loads trigger words and gives one trigger per branch.
- `SKILL.md` at most 6 KB, each reference at most 6 KB. A reference is linked from `SKILL.md` with the condition that loads it.
- State rules positively. A prohibition is a guardrail paired with the positive target.
- End each procedure with a checkable completion criterion.
- Delete what a capable model already does by default and what a linter enforces. Put enforceable rules in `go-gates`.
- Say each thing once and point to other skills by name.
- A skill that needs saved settings must tell the agent to check them at task entry and ask for the relevant setup if missing, before starting dependent work. A saved opt-out counts as configured. Reuse settings across branches and sessions.
- Plain prose: no emojis, no em dashes, no filler.
- Provider-agnostic: no provider name, home directory or invocation syntax (`/name`, `$name`, `@name`). Name a skill in backticks. The installer picks the provider, and `lint-skills` enforces this.
- A new skill that is not part of the default install goes in `OPT_IN` in `scripts/lib/skills.mjs`.

## Commands

```bash
npm run check    # lint, catalog check, scrub and tests
npm run catalog  # regenerate catalog.json after adding or editing a skill
```

Nothing here names a go-gates version or copies its rule list: the skill, the hook and the evals run the latest tag, and `go-gates rules` prints the rules. A test fails when a version is pinned. Set `GO_GATES_VERSION` to run the evals against one version.

Run `npm run catalog` whenever a skill is added, renamed or its description changes, then `npm run check`.
