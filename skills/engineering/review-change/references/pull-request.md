# Reviewing a pull request

Applies when the target is a pull request, usually someone else's. Approve when the change does what its ticket asks and leaves the code healthier, not when it is perfect. Fewer verified findings beat a long list, because unacted comments teach authors to stop reading.

## Read-only

Never post, approve, request changes, comment on the tracker or touch the user's working tree (no checkout, stash or reset there). A throwaway worktree elsewhere is not the user's working tree. Read with `git fetch`, `git show <ref>:<path>` and `git diff`. Publishing needs the user's approval of the exact text.

## What can block

A teammate's pull request is held to the project's standard, not to this kit's. A blocker breaks an acceptance criterion, correctness or security, or a rule the project enforces: its CI checks, its lint and test commands, a convention a repository file documents, or a recorded waiver. A kit rule the project does not follow is at most one grouped non-blocking `suggestion`, and leave it out when the author would not act on it. To tell, grep the project's own code for both forms: the rule is not followed when the other form appears more often. Group every hit of one rule into one finding.

## Facts and scope

- Run `gh pr view <n> --json title,body,baseRefName,headRefName,headRefOid,commits,files,reviews` and `gh pr checks <n>`.
- Diff against the pull request's real base, which may be another feature branch in a stack: `git diff origin/<base>...origin/<head>`. This replaces step 1's diff. The gates must run on the pull request's code, not on the user's branch, so create a throwaway worktree with `git worktree add --detach <tmp dir> origin/<head>` and run `go-gates` from it as `check.sh --root <tmp dir> --base origin/<base> --added-only --repo-lint "<config Lint>" --waive "<config waivers>" --race`. Read the log file it names, since the console shows the first lines only, then remove the worktree with `git worktree remove --force <tmp dir>`. Skip IDE inspections, since the IDE holds another branch.
- Report only lines the pull request adds or changes, or behavior they introduce. Code from a stacked base, untouched lines and "the same problem exists elsewhere" are not findings. Existing code appears only as evidence.
- Name dependencies in other repositories the change relies on, such as an endpoint another pull request adds, and their merge order.
- Read existing threads with `gh api repos/{owner}/{repo}/pulls/<n>/comments` and the review bodies. Raise nothing already raised, and check that replies saying a point was addressed are true at head.

## Requirements

Read the linked ticket with any tool that reaches it, then its parent and the plan or spec, comments included. Extract the acceptance criteria, non-goals and sibling tasks, naming each criterion's source. Work a sibling owns is out of scope, and a non-goal the diff touches is a question to the author. When no tool reaches the ticket, use the pull request description and list the unread sources under Limits.

## Verify before writing

Trace the path, read the callee and search for existing handling. Reproduce runtime behavior when you can do so without side effects. Local containers and throwaway worktrees are fine. Shared environments and production are read-only, and calls that cost money or send messages need the user's yes. Record how each finding was verified.

- Reproduced failure (an error response, a crash, wrong data): at least a `suggestion`.
- Mechanism confirmed, impact unknown: a `question` that states what is confirmed.
- Not confirmed: a `question`, never an `issue`.
- Confirmed not to happen: leave it out and note the evidence.
- A rule breach a check reports is an `issue` when it can block (see above). Otherwise it follows "What can block": a grouped `suggestion` or nothing.

Label findings with Conventional Comments: `issue`, `suggestion`, `question`, `todo` or `nitpick`, each blocking or non-blocking, plus `praise` with neither. Only `issue` and `todo` block. Group nitpicks on one line.

## Write the review

Save it to `<memory>/<repo>/reviews/pr-<n>-<YYYY-MM-DD>.md`, where `<memory>` is `$AI_MEMORY_HOME` or `~/.ai-memory` and `<repo>` is the repository name without the owner (`app` for `org/app`), taken from the pull request and not the session's workspace. Append `-2`, `-3` instead of overwriting. After your own pass, read earlier reviews in the same folder. Verify each earlier finding again, and keep only those that still hold, as your own findings.

```markdown
# PR #<n> review: <title>

Verdict: <Approve | Approve with comments | Request changes>, <one sentence why>
Head reviewed: <sha>
Merge prerequisites: <stacked base, companion pull requests, other repositories, flags, or none>
Checks: <each gate and CI check with its result, waivers applied>

## Requirements
Sources read: <ticket, parent, plan, siblings checked>
| # | Criterion (source) | Where in diff | Status |
|---|---|---|---|
| R1 | <criterion> (<source>) | `path:line` | Met, Partial, Missing, or Out of scope (<sibling>) |
Non-goal touched: <item or none>
Beyond the ticket: <behavior no source asks for, or none>

## Findings
**<label> (<blocking or non-blocking>):** <subject> `path:line`
<why, evidence, direction>
Verified: <how>

**nitpick (non-blocking):** <a, b and c on one line>

## Suggested comments
**`path:line`** (<label>)
> <text ready to paste>

## Limits
<what you did not run or read, unreachable sources, and a review without a fresh context>
```

Suggested comments hold only findings the author would likely act on, never points another thread raised, a sibling owns or the plan records as a decision, and nits only when the cost is real. Anchor each to a head line or mark it as a pull request comment. Write in the pull request's language, as a question or suggestion with a one-sentence reason. When nothing is worth posting, say so. Before the user posts, fetch the pull request again and drop what no longer applies.
