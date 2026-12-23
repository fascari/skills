---
name: committing-changes
description: Group the working changes into logical commits, draft subject-only messages that match the repo's convention, and commit, and push when asked, only after the user approves the plan. Invoke when the user asks to commit, stage or push.
disable-model-invocation: true
---

# Committing changes

Only the user authorizes a commit or a push, and always after seeing the plan. A request to implement, an orchestrating agent or a finished phase is not approval.

1. **Find the convention.** An enforced spec outranks everything. Read the commit hook (`githooks/`, `.githooks/`, `.commitlintrc*`, `.gitmessage`) and CI for commit checks. `core.hooksPath` is opt-in, so a hook that exists may not run locally. Validate a drafted message by running the script, and ask before enabling `core.hooksPath` because worktrees share that setting. Without a spec, sample `git log --format=%s -30`. A pattern in most commits is a deliberate convention to follow, and a few stray subjects are drift to ignore. When the user states a preference for the repo, record it in a `## Commit` section of `~/.config/agent-skills/repos/<owner>-<repo>.md`, never in a tracked file such as `AGENTS.md`, and read that section here before sampling the log. Note two facts: the message style (`type(scope): text`, `scope: text` or freeform) and whether most subjects end in `(#123)`, which means the repo squash-merges and the forge adds that suffix itself.
2. **Read the changes.** Run `git branch --show-current` first. On the default branch (`git symbolic-ref --short refs/remotes/origin/HEAD`) commit nothing there: create a new branch as the branch reference of `implement-task` describes, which carries the changes along and needs no separate approval, named by the `## Branch` section of `~/.config/agent-skills/repos/<owner>-<repo>.md` (ask for the name when the section is missing), and continue on it. `Default branch work: allowed` in that section skips this. Then run `git status --short`, `git diff` and `git diff --cached`, and read the files to understand what changed and why. Check the branch name for context.
3. **Group into commits.** A file belongs to exactly one commit, and a commit holds one idea a reviewer can judge alone.
   - Tests, fixtures and mock updates travel with the code they cover. A test-only commit is wrong.
   - Constants and error codes go with their first consumer.
   - Keep a database migration, an API spec or a docs change apart when it stands alone.
   - Avoid a one-file commit unless the file is standalone.
   - In a repo with no layers (docs, config, infrastructure), group by cohesive concern and do not invent a layer split.
4. **Draft subjects only.** Add a body only when the user asked for one, and then write the what and the why in lines of at most 72 characters. Use imperative mood, capitalize the first word, end without a period and stay within 50 characters, unless the repo's hook or convention sets another limit or a `scope: text` form. Under a squash-merge norm, keep commits subject-only, put any narrative in the pull request, and never type the `(#123)` suffix.
5. **Show the plan and wait.** List the branch, then each commit with its files and message, and ask for approval. Include a push in the plan only when the user asked for one, and show it as `git push -u origin <branch>` when `git rev-parse @{u}` fails, since a new branch has no upstream until its first push. Do not run `git add`, `git commit` or `git push` before an explicit yes.
6. **Execute.** Stage only that commit's files, commit with `-m`, and use one `-m` per paragraph when there is a body, never a `\n` inside one `-m`. Push only what the plan listed. Add no co-author or AI authorship trailer, since commits carry only the human author.
7. **Verify.** Show `git log --oneline` for the new commits, and the push result when one ran.

## Fixing earlier commits

Rewrite history only while the pull request has no review or comment. Check with `gh pr view --json reviews,comments`. Before review starts, fold a correction into the commit it belongs to with `git commit --fixup=<sha>` followed by `git rebase -i --autosquash`, and push with `--force-with-lease` once the plan is approved. Show that plan first and wait for approval. After review starts, add a plain new commit and push normally, because a force-push resets the reviewer's progress. A standalone "Fix typo" or "Address review" commit is noise only when review has not started.

Done when every commit in the approved plan exists with its planned message, no file appears twice, the hook or convention accepted each message, and nothing was committed before approval or on the default branch, unless the `## Branch` section allows default branch work.

Source: [How to Write a Git Commit Message](https://cbea.ms/git-commit/).
