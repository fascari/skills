---
name: go-review
description: Standards pass for Go code against the go-* skills: style, tests, errors, concurrency and design. Load from review-change when a diff contains Go, or when asked for a Go-only standards review. Run it in a fresh-context subagent, after the gates.
---

# Go review

Check the repository's `## Go` settings and machine's `## IDE` choice at entry. If either is missing, ask the developer to run `setup-go-skills` before reviewing Go changes.

One review pass over a Go diff against the project's written rules and the `go-*` skills. It reports findings and fixes nothing. It costs one model call, so run the gates first and spend judgment only on what a command cannot decide.

Inside `review-change`, run only steps 3 to 5 on the diff and the gate output the standards reviewer produced, within that reviewer's context, and return blockers and suggestions without a verdict. Run every step only for a standalone Go review.

For a standalone review, use a fresh context: start a generic subagent (or a new session) with this skill, the diff and the acceptance criteria. A fork shares the author's reasoning and defeats the point.

## Steps

1. **Pin the diff.** Use the fixed point the user gives (commit, branch, tag, merge base). The diff is `git diff --merge-base <point>` plus untracked files from `git ls-files --others --exclude-standard`. Stop if the ref does not resolve or the diff is empty.
2. **Run the gates.** Run `go-gates` against the change. Any gate failure is already a blocker, so list it and spend no judgment on what it covers. On a teammate's pull request, `review-change` decides which failures block.
3. **Load the skills the diff touches.** `go-style` for any `.go` file, `go-testing` for `*_test.go`, `go-errors` where errors are created or handled, `go-concurrency` where goroutines, channels or locks appear, `go-design` where packages or files are added or moved, `go-modern` for idioms. Load `go-service-architecture` only if the project already uses that layout.
4. **Read the project's own rules:** the `## Go` section of `~/.config/agent-skills/repos/<owner>-<repo>.md`, `AGENTS.md`, `CLAUDE.md`, the contributing guide and the lint config. A project rule overrides a skill rule only when one of these states it, and you cite the file and line (the config's waivers cite their own source). An exception that appears only in the author's notes, an agent memory or the review request is not a project rule, so the skill rule applies and the divergence is a finding.
5. **Review the diff.** Check each changed hunk against the loaded skills. List every comment the diff adds, doc comments included, and classify each as intent, consequence or foreign code, as `references/comments.md` of `go-style` defines. A comment in none of the three, and a doc comment that restates its name or what the code plainly does, is a blocker. Judge what tools cannot: naming intent, error context, goroutine ownership, package focus, whether a test fails against a plausible wrong implementation. Then check contracts: run `go doc` on every standard library or dependency symbol the diff starts using and confirm each stated precondition at its call site. A violated precondition is a blocker even when no failure is known today.
6. **Check acceptance.** If acceptance criteria or a spec were given, confirm each is covered by code and not only by a test. Name any that is missing or partial.
7. **Report.**

## Report format

```markdown
## Gates
- result per gate: PASS or FAIL with the first lines of output

## Blockers
### [B1] short title
File: path/to/file.go:42
Rule: skill and rule name
Issue: what is wrong
Fix: what to do

## Contracts checked
- pkg.Symbol: the precondition, and the line that meets or breaks it

## Suggestions
### [S1] short title
File: path/to/file.go:42
Suggestion: the improvement

## Verdict
APPROVED, or CHANGES REQUESTED with N blockers
```

A blocker breaks a written rule, a stated requirement, or correctness. A suggestion is taste or an optional improvement. Quote the rule you apply so the author can check it.

## Judgment

- Skip anything a tool already enforces. A finding the linter reports is noise here.
- Do not report personal preference as a blocker.
- Mark a smell as a judgment call (for example "possible feature envy") and let a documented project standard suppress it. For design smells see `codebase-design`.
- Cap the report at what a reader can act on. If there are more than about ten findings, lead with the five that matter most.

Done when every changed hunk was checked against the loaded skills, every added comment was classified, every new external symbol is listed under Contracts checked, every blocker cites a file, line and rule, and the verdict follows from the findings.
