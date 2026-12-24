---
name: go-review
description: Standards pass for Go code against the go-* skills: structure, errors, contracts, tests and comments. Load from review-change when a diff contains Go, or when asked for a Go-only standards review. Run it in a fresh-context subagent, after the gates.
---

# Go review

Check the repository's `## Go` settings and machine's `## IDE` in `~/.config/agent-skills/user.md` at entry. If either is missing, ask the developer to run `setup-go-skills` before reviewing Go changes.

Review a Go diff against the project's written rules and the `go-*` skills. Report findings and fix nothing. A command already decided what a command can, so spend judgment on the rest, structure first.

Inside `review-change`, run steps 3 to 6 on the diff and the gate output the standards reviewer produced, and return the report without a verdict. Run every step only for a standalone review, in a fresh context: a generic subagent or a new session with this skill, the diff and the acceptance criteria. A fork shares the author's reasoning and defeats the point.

## Order

One reviewer covers the whole diff, in this order. The numbers are the preferences of `go-style`.

| Part | Reads | Checks |
|---|---|---|
| structure | `codebase-design`, `go-design`, and `go-service-architecture` only if the project uses that layout | each smell by name, preferences 1, 7, 8, 9, 13 and 14 |
| correctness | `go-errors`, `go-modern`, `go-concurrency` where goroutines, channels or locks appear | preferences 3 to 6, and the contract of each new external symbol |
| tests and comments | `go-testing` | preferences 2, 10, 11 and 12 |

## Steps

1. **Pin the diff.** Use the fixed point the user gives (commit, branch, tag, merge base). The diff is `git diff --merge-base <point>` plus untracked files from `git ls-files --others --exclude-standard`. Stop if the ref does not resolve or the diff is empty.
2. **Run the gates.** Run `go-gates` against the change. A failure is already a blocker, so list it and spend no judgment on it. On a teammate's pull request, `review-change` decides which failures block.
3. **Load the rules** in the table and `go-style`, with every reference whose condition applies, and the project's own: the `## Go` section of `~/.config/agent-skills/repos/<owner>-<repo>.md`, `AGENTS.md`, `CLAUDE.md`, the contributing guide and the lint config. A project rule overrides a skill rule only when one of these states it, and you cite the file and line. An exception found only in the author's notes is not a project rule.
4. **Collect the inventory.** Run the commands in `references/inventory.md` before you judge.
5. **Judge.** Take each preference and smell over the whole diff, and record every hit. It passes only with evidence: the command and what it returned, or the lines you read. Otherwise it is NOT VERIFIED. Then read the diff once more for what no rule names: wrong behavior, partial writes, a comment that is not true.
6. **Check acceptance.** If criteria or a spec were given, confirm the code covers each one, not only a test.
7. **Report** in the format below.

## Report format

Every section is required. One with nothing to list says "none" and names the command that showed it.

```markdown
## Gates
- result per gate, with the first lines of a failure

## Structure
| File or type | Its one role | Smell, or none |

## Rules checked
| Rule | PASS, FAIL or NOT VERIFIED | Evidence |

## Contracts checked
- pkg.Symbol: the precondition, and the line that meets or breaks it

## Comments
| File and line | Kind, or DELETE, SHORTEN or FALSE | Why |

## Blockers
- [B1] title, every path:line, the rule, what is wrong, the fix

## Suggestions
- path:line, the improvement

## Verdict
APPROVED, or CHANGES REQUESTED with N blockers
```

A blocker breaks a numbered preference, a project rule, a stated requirement or correctness. A smell is a judgment call, so name it, quote the line and suggest, unless it also breaks one of those. Skip what a gate reports. Order blockers by impact, list all of them, and group the hits of one rule into one.

Done when every preference has a row with evidence, every new type, comment and external symbol is listed, and the verdict follows from the findings. A NOT VERIFIED row rules out APPROVED.
