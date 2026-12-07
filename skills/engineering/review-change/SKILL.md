---
name: review-change
description: Review a diff, branch or pull request in any language on two axes, requirements and standards, using fresh-context reviewers. Load when asked to review changes or a PR. Uses go-review for the standards of Go code.
---

# Review change

1. **Pin the diff.** Use the fixed point the user gives (commit, branch, tag, merge base). The diff is `git diff --merge-base <point>` plus untracked files from `git ls-files --others --exclude-standard`. For uncommitted work with no point given, compare against `HEAD`. For a task review, pass the task's paths (`git diff <point> -- <paths>`) so unrelated worktree changes stay out. Stop if the ref does not resolve or the diff is empty. Ask if the comparison point is ambiguous.
2. **Gather inputs.** Find the ticket, spec or acceptance criteria: in the conversation, a path the user gives, or a reference in the commit messages. If there is none, the requirements axis reports "no criteria available". Collect the repo's coding standards (`AGENTS.md`, `CLAUDE.md`, contributing guide, linter config). Run the repo's checks for the affected area, and `go-gates` when the diff has Go, unless current results for the same diff exist.
3. **Review in fresh contexts.** Start one generic subagent per axis, with a fresh context, the diff and the check results:
   - **Requirements:** with the criteria. Trace each criterion through the code to an entry point. Report missing or partial behavior, unrequested changes and regression risks.
   - **Standards:** with the repo's standards. Report what the checks cannot decide: naming, error handling, test quality, design. For design smells, use `codebase-design`. For Go files, run `go-review` inside this subagent with the diff and the check results, and include its findings.
   If the tool cannot start subagents, review each axis in turn in the current context and state that in the verdict, since the reviewer shares the author's reasoning.
4. **Report.** Merge both results:
   - **Blockers:** file and line, the criterion or rule broken, and the fix. A blocker breaks a stated requirement, a documented rule or correctness.
   - **Suggestions:** optional improvements, kept separate.
   - **Limits:** missing criteria, checks that did not run, review done without a fresh context.
   - **Verdict:** approved, or changes requested with the number of blockers.
   Report findings only. Fixing is the implementer's job.

Done when both axes have a stated result, every blocker cites a file, line and rule or criterion, and the verdict follows from the findings.

Source: [Code review](https://www.aihero.dev/skills-code-review).
