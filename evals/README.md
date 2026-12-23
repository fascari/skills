# Evals

Evals answer one question: does installing these skills make an agent produce better Go for less? Quality is measured by commands and regular expressions, never by a model's opinion.

## What is here

| Path | Purpose |
|---|---|
| `scenarios.json` | Prompts with the skill each one exercises and its deterministic graders |
| `fixtures/projects/lending/` | A small Go module the agent works on |
| `fixtures/projects/circulation/` | A small HTTP service with SQLite, for a whole feature that touches several packages |
| `fixtures/acceptance/` | A feature request and the tests the agent never sees |
| `fixtures/solutions/` | A good and a bad reference solution, used to prove the graders discriminate |
| `grade.mjs` | The graders: `gates` (runs `go-gates check`), `acceptance`, `methods-per-type`, `comment-lines`, `file-exists`, `regex` |
| `run.mjs` | Live runner that drives your agent command with and without the skills |

## Graders

- **gates** runs the `go-gates` check on the result: format, vet, lint, style rules and tests. It needs Go and network or a module cache, because it runs go-gates through `go run`, at the latest tag or at the one in `GO_GATES_VERSION`.
- **acceptance** runs hidden tests of a suite in `fixtures/acceptance/` on a copy of the result.
- **methods-per-type** and **comment-lines** fail a type with too many methods and a comment with too many lines.
- **file-exists** checks that a file was created in the expected place.
- **regex** requires or forbids a pattern in matching files (for example `%w` must appear, `log.` must not).

## Run the graders (free, runs in CI)

```bash
npm test                                          # includes grader checks
node evals/run.mjs --grade-only <dir> --scenario testing-table
```

## Run live (spends model tokens)

```bash
# Claude Code (do not pass --bare: it skips skill discovery)
node evals/run.mjs \
  --agent-cmd "claude -p {prompt} --setting-sources project --permission-mode acceptEdits --allowedTools 'Bash(go *),Read,Edit,Write' --output-format json" \
  --provider claude --condition both --runs 3 \
  --usage-regex '"total_cost_usd":\s*([0-9.]+)'

# Codex CLI
node evals/run.mjs \
  --agent-cmd 'codex exec --sandbox workspace-write {prompt}' \
  --provider codex --condition both --runs 3

# OpenCode with setup guidance
node evals/run.mjs \
  --agent-cmd "opencode run -m \$MODEL --auto {prompt}" \
  --provider opencode --condition with-setup --runs 1
```

`{prompt}` becomes the shell-quoted scenario prompt and the command runs inside a temp copy of the fixture. Condition `without` runs with no skills, condition `with` installs the default skills into that temp project first. The runner starts each temp project with a baseline git commit, because some agent CLIs refuse to run outside a repository. Results land in `evals/results/` (gitignored) with the grader pass count, wall time and one usage number when `--usage-regex` captures it (cost or tokens, your choice).

`with-setup` installs the same default skills and adds a fixture `AGENTS.md` with the pointer block produced by `setup-go-skills`. Use it to measure the skills together with their project-level invocation guidance.

Isolation matters. Your own global instructions and user-level skills load in a normal run and can contaminate the `without` condition. `--setting-sources project` keeps Claude Code to project settings. For Codex, check which user-level skills and `AGENTS.md` apply before trusting a comparison.

Compare `with` against `without` on the same scenarios. A set that raises the pass rate and also raises token use sharply has not met the goal of quality and economy.

## Adding a scenario

1. Write a prompt a real task would produce, with an outcome a command or regex can verify.
2. Add graders that fail without the skill's guidance and pass with it. Check that on a bad and a good solution before trusting them.
3. Keep scenarios small. A scenario that needs a person to judge it does not belong here.
