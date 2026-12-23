---
name: review-change
description: Review a diff, branch or pull request, your own or a teammate's, in any language on two axes, requirements and standards, using fresh-context reviewers. Load when asked to review changes or a PR. Read-only on a PR, with suggested comments. Uses go-review for Go.
---

# Review change

When the target is a pull request, read `references/pull-request.md` first and follow it alongside these steps: it adds the read-only rule, the real base, the scope, existing threads, the requirements chain, finding labels, suggested comments and the saved review file.

1. **Pin the diff.** Use the fixed point the user gives (commit, branch, tag, merge base). The diff is `git diff --merge-base <point>` plus untracked files from `git ls-files --others --exclude-standard`. For uncommitted work with no point given, compare against `HEAD`. For a task review, pass the task's paths (`git diff <point> -- <paths>`) so unrelated worktree changes stay out. Stop if the ref does not resolve or the diff is empty. Ask if the comparison point is ambiguous.
2. **Gather inputs.** Find the ticket, spec or acceptance criteria: in the conversation, a path the user gives, or a reference in the commit messages. If there is none, the requirements axis reports "no criteria available". Collect the repo's coding standards as file paths: `AGENTS.md`, `CLAUDE.md`, the contributing guide, the linter config and `~/.config/agent-skills/repos/<owner>-<repo>.md`, whose waivers count as project rules.
3. **Review in fresh contexts.** Start one generic subagent per axis, with a fresh context. Give it the diff command, the criteria and the standards file paths, and nothing from the author: no accepted exceptions, no justifications, no gate results. A reviewer that receives the author's conclusions checks them instead of the code, so each reviewer produces its own tool output. Tell each one that a rule or criterion passes only with evidence, a command with its result or the lines read, and is otherwise NOT VERIFIED.
   - **Requirements:** with the criteria. Trace each criterion through the code to an entry point, then to the test that proves it, in every language of the diff. Break the behavior in a throwaway copy and run that test: one that still passes is a finding. Report missing or partial behavior, unrequested changes and regression risks.
   - **Standards:** with the repo's standards. Run the repo's checks for the affected area and the language's gate skill (`go-gates` for Go) yourself, and report every failure not covered by a recorded waiver. On a teammate's pull request, the reference's "What can block" decides which failures and which `go-review` findings block. Then report what the checks cannot decide, structure first: the smells `codebase-design` names, then naming, error handling and test quality. For Go files, follow `go-review` with the diff and the gate output you produced, and include its whole report. For the files no language skill covers, tests included, give each project rule its own row with the lines read.
   If the tool cannot start subagents, review each axis in turn in the current context, run the gates yourself, and state under Limits that the review had no fresh context.
4. **Check each report before merging.** Compare it with the format its skill requires. A missing section or a rule with no row or no evidence makes the report incomplete, so send it back to the same reviewer with the gap named. If the gap stays, list it under Limits as not verified. Never fill it from your own reading.
5. **Report.** Merge the results:
   - **Blockers:** file and line, the criterion or rule broken, and the fix. A blocker breaks a stated requirement, a documented rule or correctness.
   - **Suggestions:** optional improvements, kept separate.
   - **Limits:** missing criteria, checks that did not run, review done without a fresh context.
   - **Verdict:** approve, approve with comments, or request changes with the number of blockers.
   Report findings only. Fixing is the implementer's job.

Done when both axes have a stated result, no report has an unexplained gap, a pull request review is saved and nothing was posted, the gates ran inside the review rather than being handed in, every blocker cites a file, line and rule or criterion, and the verdict follows from the findings.

Sources: [Code review](https://www.aihero.dev/skills-code-review), Google's [The Standard of Code Review](https://google.github.io/eng-practices/review/reviewer/standard.html) and [Navigating a CL](https://google.github.io/eng-practices/review/reviewer/navigate.html), and [Conventional Comments](https://conventionalcomments.org/).
