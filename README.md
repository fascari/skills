![From an unclear ticket to a reviewed commit: a tangled idea, a question, a checked task, a review and a commit](docs/images/banner.svg)

# skills

Agent skills for software engineering: a task flow from an unclear ticket to a reviewed commit, language rule sets (Go first), and an installer for Claude Code, Codex CLI, GitHub Copilot, OpenCode and Grok.

Documentation: [felipeascari.dev/skills](https://felipeascari.dev/skills/)

## Install

Requires Node 22.12 or newer.

```bash
npx github:fascari/skills add                       # interactive
npx github:fascari/skills add --provider claude     # default set for one tool
npx github:fascari/skills update --provider claude  # refresh what you installed
```

The installer copies skills into each tool's directory, keeps any skill you edited unless you pass `--force`, and `--dry-run` shows the plan without writing. Other commands: `remove`, `list` and `doctor`. Your global instruction file and `~/.config/agent-skills` are yours, so `update` never edits them: it warns, as `doctor` does, when they hold an old `go-skills` block or cite a skill file that is gone.

### Run the Go gates before the agent stops

A skill asks the agent to run `go-gates`. A hook runs it every time, and hands a failure back to the agent until it is fixed or it gives up and tells you:

```bash
npx github:fascari/skills hook add --provider claude,opencode
```

It needs Go and [golangci-lint](https://golangci-lint.run) on the machine, and tells you when one is missing. It acts only in repositories with a `## Go` section written by `setup-go-skills`. It is a fast first answer, so keep `go-gates` in the CI as the guarantee.

## Start

Invoke `which-skill` in the agent you use and describe what you want to do. It names the skill to run next and stops. Nothing is committed until you run `committing-changes`, and [the task flow](docs/flow.md) shows how the steps connect.

## Skills

### First use

Before starting a workflow, the agent checks the saved settings its skills depend on. If a required choice is missing, it asks you to run the appropriate setup and waits before starting the dependent work. You do not need to remember to run setup yourself.

- Specs and delivery issues: `setup-tracker` records `## Tracker` once per repository.
- Go implementation, checks and review: `setup-go-skills` records `## Go` once per repository and `## IDE` once per machine. Choosing no IDE is a saved choice.

The same rule applies to other required settings. Reuse them across sessions and branches, and change them only when requested or when they no longer apply. Work that requires none of these settings can start immediately.

### You invoke

| Skill | Use it when |
|---|---|
| `which-skill` | you are not sure where to start |
| `clarify-task` | the behavior of a ticket is still open |
| `plan-delivery` | the work holds several behaviors, or spans repositories |
| `implement-task` | the ticket is clear and you want it built and checked |
| `committing-changes` | the changes are ready to be grouped into commits |
| `creating-pull-request` | the branch is ready for review |
| `setup-tracker` | once per repository, to choose where specs and issues live |
| `save-memory` | you want something remembered across sessions |

### The agent loads

| Skill | When the task fits |
|---|---|
| `verify-change` | a change needs to be run, because tests cannot show its behavior |
| `review-change` | a diff, branch or pull request needs a review |
| `codebase-design` | you design a module or interface |
| `remove-ai-tells` | a text needs cleaning before it is published |

### Language sets

Go is the first language with its own skills and setup. See [the Go guide](docs/go.md).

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
