# How skills behave in each provider

What the providers document about loading, triggering and discovering skills, and what that means for this set. Items marked "not verified" were not confirmed against the provider's documentation or a live run.

Sources: the Claude Code skills documentation (code.claude.com/docs/en/skills), the Codex skills documentation (developers.openai.com/codex/skills) and the Agent Skills specification (agentskills.io).

## Loading model

Every provider listed here follows progressive disclosure. Only a short entry per skill is always in context. The body loads when the skill is chosen. Files a skill points to load only when the body tells the agent to read them.

| | Claude Code | Codex |
|---|---|---|
| Always in context | name and description. Description plus `when_to_use` is cut at 1,536 characters | name, description and file path. The list uses at most 2% of the context window, or 8,000 characters when the window is unknown |
| When the list is too large | not applicable at this size | Codex shortens descriptions first, then may omit skills and show a warning. `skills.max_context_tokens` raises the budget up to 10,000 tokens |
| Body | enters the conversation as one message when the skill is invoked and stays for later turns | Codex reads `SKILL.md` when it selects the skill |
| After compaction | the most recent invocation of each skill is re-attached, up to 5,000 tokens each and 25,000 tokens combined | not documented |
| Changes while running | detected live; `/reload-skills` forces it | detected automatically; restart if an update does not appear |

GitHub Copilot: not verified. OpenCode is documented in its own section below.

## What this set costs

- The 11 descriptions total about 2,300 characters, roughly 600 tokens, always loaded. That sits far below both providers' limits.
- A loaded `SKILL.md` is at most 6 KB, about 1,500 tokens. References add tokens only when read.
- Scripts under `scripts/` cost nothing until run, and their output is what enters context.

## Invocation

| | Claude Code | Codex |
|---|---|---|
| By description | the agent loads a skill when the task matches | implicit invocation when the task matches the description |
| By name | `/skill-name`, also in `claude -p "/skill-name"` | `$skill-name`, or `/skills` to pick |
| User-invoked only | `disable-model-invocation: true` removes the description from context. The agent cannot start the skill on its own, and Claude Code blocks the attempt unless the message contains `/skill-name` as a separate word | `agents/openai.yaml` with `policy.allow_implicit_invocation: false`. Explicit `$skill` still works |

`setup-go-skills` carries both mechanisms. A descriptor read by neither provider is simply ignored: Claude Code ignores frontmatter fields it does not know.

Claude Code also has a `paths` field that activates a skill for matching files, for example `**/*.go`. This set does not use it yet. It would target the main risk, skills that do not fire for Go work, but it is a Claude Code extension, so test it before adopting it.

## OpenCode

From the OpenCode skills documentation (opencode.ai/docs/skills), version 2 of the config.

- **Discovery:** global `~/.config/opencode/skills`, plus `~/.claude/skills` and `~/.agents/skills` for compatibility. In a project, `.opencode/skills`, `.claude/skills` and `.agents/skills`, searched from the working directory up to the filesystem root at every level.
- **Identity:** the skill id comes from the path (the directory name), not from the `name` field, which is only a display label. Ids are exact and case-sensitive.
- **One definition per id.** When two sources define the same id, the later source wins: built-in, then `.claude/skills`, then `.agents/skills`, then `~/.config/opencode/skills`, then project `.opencode/skills`, then explicit `skills` entries in the config. A second copy therefore cannot show twice, but an older copy can shadow a newer one.
- **Loading:** at each model step the list holds id, name and description for skills that have a description. The agent loads one by calling the `skill` tool with its id. OpenCode then adds the body without frontmatter, the skill's base directory and up to ten supporting file paths. Supporting file contents load only when the skill tells the agent to read them. You can load a skill yourself by mentioning `@skill-id`.
- **User-invoked skills:** `disable-model-invocation: true` removes the skill from the model's list. It stays registered and can still be loaded explicitly by id, so this is weaker than Claude Code's block.
- **Isolating a test:** user-level skills load too, so a test project should restrict them with `permissions` entries. With `skill` as the action, the last matching rule wins and `deny` hides a skill from the model.

```jsonc
{
  "permissions": [
    { "action": "skill", "resource": "*", "effect": "deny" },
    { "action": "skill", "resource": "go-*", "effect": "allow" },
    { "action": "skill", "resource": "codebase-design", "effect": "allow" },
    { "action": "skill", "resource": "setup-go-skills", "effect": "allow" }
  ]
}
```

### Verified in a live run

Observed on 2026-12-07 with OpenCode 2.4.5, one run per prompt, so treat the numbers as indications.

- `opencode run --format json` emits `step_start`, `tool_use`, `text` and `step_finish` events. A skill load is a `tool_use` event whose tool is `skill`, with the id in `state.input.id`. `step_finish` carries token counts.
- A `permissions` rule hid user-level skills from the model, and `disable-model-invocation: true` hid `setup-go-skills` from its list.
- OpenCode reads `~/.claude/CLAUDE.md` as global instructions when there is no `~/.config/opencode/AGENTS.md`. In the one run observed, a global instruction pointing at a different rule set made the agent read that set first and skip the matching skill. `OPENCODE_DISABLE_CLAUDE_CODE_PROMPT=1` turns this off. The background service reads it at start, so use `opencode run --standalone` to keep the change to one private server.
- Ten advertised skills added about 775 input tokens to a trivial prompt.

## Grok

From the Grok skills guide shipped with the CLI (`~/.grok/docs/user-guide/08-skills.md`), version 1.0.112.

- **Discovery:** at each level Grok reads `.grok/`, `.agents/`, `.claude/` and `.cursor/`, each with a `skills/` and a `commands/` directory. Levels, highest priority first: the working directory, every parent up to the repo root, then the home directory (`~/.grok/`, `~/.agents/`, `~/.claude/`, `~/.cursor/`). Discovery ignores `.gitignore`.
- **One definition per name.** A higher-priority location overrides a lower one, and within one directory a `skills/` entry beats a `commands/` file of the same name.
- **Invocation:** `disable-model-invocation: true` is read from the frontmatter, so no sidecar file is needed. A skill is run by its slash command, and `/skills` lists them.
- **Installer:** user scope writes `~/.grok/skills`. Project scope writes `.agents/skills`, the directory shared with Codex, Copilot and OpenCode. Because Grok also reads `~/.claude/skills` and `~/.agents/skills`, the installer skips it when Claude Code or Codex is selected too.
- **Not live-tested.** Checked against the documentation only.

## Where skills are found

| | User | Project |
|---|---|---|
| Claude Code | `~/.claude/skills/<name>/SKILL.md` | `.claude/skills/<name>/SKILL.md`, also nested directories |
| Codex | `~/.agents/skills/<name>/SKILL.md` | `.agents/skills/<name>/SKILL.md` from the working directory up to the repository root |
| Grok | `~/.grok/skills/<name>/SKILL.md`, also `~/.agents/skills` and `~/.claude/skills` | `.grok/skills`, `.agents/skills`, `.claude/skills` from the working directory up to the repository root |

- Claude Code and Codex follow symlinked skill folders. OpenCode: not documented. The installer always copies, so it does not rely on this.
- Claude Code applies precedence when names collide (enterprise over personal over project) and loads a skill reached through several paths once. Codex does not merge skills with the same name: both appear.
- The `go-` prefix keeps these names clear of other sets. Two sets that both teach Go rules still load together and duplicate tokens, so run one set per project while comparing.

## Pitfalls when testing

- **Claude Code `--bare` skips skill discovery.** In bare mode the agent does not receive the list of available skills at all. Never use it to validate skills.
- **Your own configuration contaminates a comparison.** A normal run also loads user-level skills and global instructions. `--setting-sources project` keeps Claude Code to project settings. For Codex, check the user-level skills and `AGENTS.md` that apply.
- **`codex exec` needs a git repository** unless `--skip-git-repo-check` is passed. It runs read-only unless `--sandbox workspace-write` is set.
- **Frontmatter must start on the first line.** If the YAML does not parse, Claude Code still loads the body but cannot match the description. `claude plugin validate <skills-dir>` reports files whose frontmatter does not parse.

## How to tell that a skill fired

- Claude Code: in `--output-format stream-json --verbose` output, look for a `tool_use` block of the `Skill` tool. Confirm the exact field names on the first run.
- Codex: in `codex exec --json` output, look for a command execution that reads the skill's `SKILL.md`. This is inferred from how Codex loads a skill, so confirm it on the first run.

Both signals are cheap to extract from a transcript, which is what the live evals in `evals/` use to compare runs with and without the skills.
