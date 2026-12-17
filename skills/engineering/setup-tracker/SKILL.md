---
name: setup-tracker
description: Record where this repository's specs and issues live, so plan-delivery and implement-task can save and reload them across sessions. Run once per repository. Asks one question, an issue tracker or local Markdown, and keeps everything outside the repository.
disable-model-invocation: true
---

# Set up the tracker

`clarify-task` saves a spec, `plan-delivery` writes a spec and its issues, and `implement-task` reloads one issue in a fresh session. This skill records where they go for one repository. Explore, ask, confirm, then write.

## Where things live

These paths are fixed, so the skill never asks for them:

- **Work folder:** `<memory>/<repo>/specs/<feature>/`, where `<memory>` is `$AI_MEMORY_HOME` when set and `~/.ai-memory` otherwise, and `<repo>` is the repository name. One folder per feature holds `spec.md`, `issues/NN-<slug>.md` and `verify.md` (`verify-NN.md` for one issue).
- **Reviews:** `<memory>/<repo>/reviews/`.
- **Link:** `.scratch` in the clone points to `<memory>/<repo>/`, so the IDE shows specs and reviews, and `.git/info/exclude` keeps it out of git.
- **Config:** `~/.config/agent-skills/repos/<owner>-<repo>.md`, one file per repository, keyed by the `origin` remote. Each setup skill writes only its own section. Machine settings live in `~/.config/agent-skills/user.md`.

## Steps

1. **Explore.** Run `git remote get-url origin`. Read the config file if it exists. List the issue tracker and wiki tools this agent can reach: a CLI such as `gh` or `glab`, or an MCP server.
2. **Ask one question,** leading with the recommendation: do the spec and its issues go to an issue tracker the agent can reach, or stay as local Markdown in the work folder? Recommend the tracker the team already uses when the agent can reach it, else local Markdown. For a tracker, also ask the project or board and where the spec goes (a parent issue or a wiki page).
3. **Check access.** For a tracker, run one read-only call (list the project or fetch a known issue) and record the exact tool. If it fails, say what is missing and fall back to local Markdown.
4. **Write.** Create `<memory>/<repo>/specs/` and `<memory>/<repo>/reviews/` if missing. Create the `.scratch` link at the clone root unless something else already uses that name, and add `.scratch` to `.git/info/exclude`, which is local to the clone, never to `.gitignore`. Replace the `## Tracker` section of the config file, or create the file with it:

```markdown
## Tracker
Specs and issues: <local Markdown | tracker name and project>
Spec location: <spec.md in the work folder | parent issue | wiki space>
Access: <none, local | CLI command or MCP server, and the read call that worked>
Updated: <date>
```

Done when the config has a `## Tracker` section, both folders exist, `.scratch` links to them and is excluded, a tracker destination answered a read call or was replaced by local Markdown, and nothing was written inside the repository.

Source: [Setup Matt Pocock's Skills](https://www.aihero.dev/skills-setup-matt-pocock-skills).
