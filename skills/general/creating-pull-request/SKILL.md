---
name: creating-pull-request
description: Open a GitHub pull request for a branch with commits ready for review. Matches the repo's template, length and labels, then pushes and opens it only after the user approves the plan. Invoke when the user asks to open or create a PR.
disable-model-invocation: true
---

# Creating a pull request

Pushing and opening a pull request are outward-facing, so show the plan and wait for the user's approval before either. Reviewers are never assigned automatically.

1. **Check the basics.** Run `gh auth status`. Stay on a feature branch, not the default branch.
2. **Calibrate against this repo.** Conventions differ per repo, so read what this one does:
   - the default branch: `gh repo view --json defaultBranchRef --jq .defaultBranchRef.name`
   - the template: `.github/pull_request_template.md`, or `.github/PULL_REQUEST_TEMPLATE*`
   - three or four recent merged bodies in full: `gh pr list --state merged --limit 8`, then `gh pr view <n> --json body --jq .body`. Note their length, tone and how much the test section holds.
   - the labels that exist: `gh label list`
   When the change spans two repos, calibrate in each one.
3. **Check the branch name.** If CI builds an image tag or resource name from the branch (`grep -rn BRANCH_NAME` in the CI files), a `/` in the name can break the build. Use hyphens. A pull request head cannot be renamed, so renaming means opening a new one, which is safe only while no review has started.
4. **Read the work.** Compare the branch with the base: `git log <base>..HEAD --oneline` and `git diff <base> --stat`. Read the files that add endpoints, migrations or test changes. When the base is unclear, compare divergence with `git rev-list --count HEAD ^origin/<candidate>` for each candidate.
5. **Split a layered change into a stack.** When each layer builds on the previous one, use `gh stack` if `gh stack --help` works, with one branch per layer. Otherwise open one pull request per branch with `--base <previous branch>`, and after a squash merge rebase the next layer with `git rebase --onto <default> <merged branch>`. Keep each layer reviewable and passing the repo's checks alone, because merge order is deploy order where merging deploys. Merge from the bottom up and run `gh stack sync --prune` after each merge. Show the stack (branches, base chain, titles) in the plan, because submitting pushes and opens pull requests.
6. **Decide the metadata.**
   - Title: imperative and brief, in the repo's style.
   - Assignee: the current user (`@me`).
   - Labels: only labels that exist. Add none when recent merged pull requests carry none or a bot labels by path. Never create labels to fill a table.
7. **Write the body.** Use the repo's own template headings, or the shape of recent merged bodies when there is no template. Match their length.

   Describe the feature: the problem, and what a person can do now that they could not before, in words someone who does not read code follows. Keep implementation out (routes, fields, functions, packages, design choices), since the diff shows it. Only a pull request whose purpose is technical, such as a refactor, a migration or a dependency bump, explains the technical change itself.

   Add one of these only when a reviewer would be hurt by not knowing it, in one or two lines:
   - merge or deploy order across repos or pull requests when a wrong order breaks something
   - behavior that changes for someone whose code did not change
   - a rollback caveat that is not obvious

   Leave out file-by-file restatements and tables the team never uses. Link the tracker item the way the template expects, preferring a named link over a long numeric id. Check only checklist items you verified. Match the test section's habit, with one line where the team writes "CI is enough" and real steps only for a flow a reviewer must exercise. Link another pull request or issue as a bare URL alone on a list item under a short lead line so GitHub renders the reference. Put each paragraph on one unbroken line with a blank line between blocks. Add no co-author trailer. That belongs only in commit messages.

   Then load `remove-ai-tells` and apply it to the title and the body, keeping the template's headings. Do this before every plan you show, including after an edit.
8. **Show the plan and wait.** Show the title, base, assignee, labels, draft or ready, the push command and the exact `gh pr create` command. Show the body as rendered Markdown in the reply, between two horizontal rules and never inside a code block, so the user reads it as it will look on the forge. Do the same whenever the user asks to see it again. Accept "draft" as an answer.
9. **Open it.** Push first. Use `git push` so pre-push hooks run, as `git push -u origin <branch>` when `git rev-parse @{u}` fails, since a new branch has no upstream until its first push, and `--no-verify` only when the user asked for it. Write the body to a file with the file-writing tool, never a shell heredoc, then run `PAGER=cat gh pr create --title ... --base ... --assignee "@me" --body-file <file>`, adding `--label` for each label and `--draft` when requested. If a label is missing, open without it and say so.
10. **Report.** Show the URL and a short summary with `PAGER=cat gh pr view`.

Done when the user approved a plan that showed the body as rendered Markdown, focused on the feature and passed through `remove-ai-tells`, the pull request is open on the right base with the repo's template and a body of the observed length, and the URL was shown.
