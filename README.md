# skills

Agent skills for software engineering: a task flow from an unclear ticket to a reviewed commit, Go rules, and an installer for Claude Code, Codex CLI, GitHub Copilot, OpenCode and Grok.

Documentation: [felipeascari.dev/skills](https://felipeascari.dev/skills/)

## Install

Requires Node 22.12 or newer.

```bash
npx github:fascari/skills add                       # interactive
npx github:fascari/skills add --provider claude     # default set for one tool
npx github:fascari/skills update --provider claude  # refresh what you installed
```

The installer copies skills into each tool's directory, keeps any skill you edited unless you pass `--force`, and `--dry-run` shows the plan without writing. Other commands: `remove`, `list` and `doctor`.

## Start

Invoke `which-skill` in the agent you use and describe what you want to do. It names the skill to run next and stops.

Once you know the flow, start with `implement-task` for a clear ticket, `clarify-task` when the behavior is still open, or `plan-delivery` when the work holds more than one behavior a user can demo on its own or spans repositories. Nothing is committed until you run `committing-changes`. The [task flow](docs/flow.md) shows how the steps connect.

To keep specs across sessions, invoke `setup-tracker` once per repository to choose whether specs and issues go to an issue tracker or stay as local Markdown outside the repository. In a Go repository, invoke `setup-go-skills` once so the agent loads the right Go skill for each change.

## Skills

You invoke the first group. The agent loads the second on its own when the task fits.

| | You invoke | The agent loads |
|---|---|---|
| Task flow | `which-skill`, `clarify-task`, `plan-delivery`, `implement-task`, `setup-tracker`, `committing-changes`, `creating-pull-request`, `save-memory` | `verify-change`, `review-change`, `codebase-design`, `remove-ai-tells` |
| Go | `setup-go-skills` | `go-style`, `go-testing`, `go-errors`, `go-concurrency`, `go-modern`, `go-design`, `go-gates`, `go-review` |

`go-service-architecture` is opt-in. Install it by name with `--skill go-service-architecture`.

## Evals

The evals check whether the skills change what an agent produces, and at what cost. A Node.js runner gives a real agent (Claude Code, Codex or OpenCode) a task on a small Go module, with and without the skills, and grades the result with commands and regular expressions instead of a model's opinion.

```
evals/
  scenarios.json   tasks, each aimed at one Go skill, with their graders
  run.mjs          drives the agent and records passes, time and token cost
  grade.mjs        graders: go-gates checks, file presence, regex
  fixtures/        the Go module the agent works on, and reference solutions
```

Details and commands are in the [evals README](evals/README.md).

## Development

```bash
npm install
npm run check   # skill lint, catalog check, scrub gate and tests
npm run site    # build the documentation site into site/
```
