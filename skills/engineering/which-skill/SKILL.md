---
name: which-skill
description: Pick the right skill or flow for a situation. Describe what you are trying to do and it names the skill to run next, then stops. Invoke when you are unsure which skill fits or how the task flow works.
disable-model-invocation: true
---

# Which skill

Recommend and stop. Do not run the skill, edit files or start the work.

Before saying what a skill does or advising to skip one, read its `SKILL.md`. The map below only orients.

If the next skill depends on settings that are missing, recommend the setup skill first. Check `## Tracker` for specs and delivery, and for Go work `## Go` in the repository config plus `## IDE` in `~/.config/agent-skills/user.md`. Reuse saved choices across branches.

1. If the situation is unclear, ask one question about what the user wants to achieve.
2. Match it to the map. Name the skill or the sequence, say where the user's own decisions sit, and give the next skill to invoke by name, such as `implement-task`, in the syntax the user's tool uses to invoke a skill.
3. If nothing fits, say that no skill covers it. Questions about how code works, research and general conversation need none.

## Map

Working a task:
- Behavior or scope still open: `clarify-task`. It saves the agreed spec and names the next step.
- More than one behavior a user could demo on its own, or a change across repositories: `plan-delivery` writes a spec and its issues, then `implement-task` takes one issue per fresh session, opened in that issue's repository. `setup-tracker` records once per repository whether they go to an issue tracker or local Markdown.
- Clear ticket or agreed behavior: `implement-task`. It builds test-first at agreed test points, runs the repo's checks and hands the diff to `review-change`.
- A change whose runtime behavior tests cannot show: `verify-change`. `implement-task` calls it.
- A diff, branch or pull request to review, yours or a teammate's: `review-change`. It stays read-only on a pull request and drafts comments for you to post.

Shipping:
- Commit: `committing-changes`.
- Pull request: `creating-pull-request`.

Writing:
- A draft that sounds machine-written: `remove-ai-tells`.
- A fact or decision to keep across sessions: `save-memory`. To recall one, ask, and the agent searches the notes.

Design and Go:
- Shape of a module or interface: `codebase-design`.
- First time in a Go repository: `setup-go-skills`. After it, `go-style`, `go-errors`, `go-testing`, `go-concurrency`, `go-design`, `go-modern` and `go-gates` load on their own. `go-review` runs inside `review-change`, and `go-service-architecture` is opt-in.

## Context

Keep `clarify-task` and `plan-delivery` in one context window so the plan builds on the same thinking. For one demoable behavior in one repository, run `implement-task` in that same window, or in a fresh one from the saved spec when the window has grown long or drifted. When `plan-delivery` split the work, start each issue in a fresh window, working from the issue and the spec.

Done when the user has a skill name or "none fits", the reason in a sentence, and the exact command to type, and nothing was run.

Source: [Ask Matt](https://www.aihero.dev/skills-ask-matt).
