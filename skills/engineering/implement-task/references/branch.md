# Task branch

Work on a branch of this task before the first edit. Creating one needs no separate authorization, while commit, push and pull request still do.

- **On another branch than the default:** stay when its name and the commits it holds beyond the default branch belong to this task. Otherwise, or when you cannot tell, ask the user whether to create a new one.
- **On the default branch, or after that yes:** create it in the main checkout, never a worktree, with `git fetch origin <default>` and then `git switch --no-track -c <name> origin/<default>`. `--no-track` leaves the upstream for the user's first `push -u`. Uncommitted changes come along.
- **The switch refuses because of a conflict:** stop and tell the user, with no stash and no change to the index.

Find the default branch with `git symbolic-ref --short refs/remotes/origin/HEAD`, or `git ls-remote --symref origin HEAD` when that ref is unset.

Take the name from the `## Branch` section of `~/.config/agent-skills/repos/<owner>-<repo>.md`. When the section is missing, ask for the name, then save the pattern the user gives there as `Name:` and `Updated:` lines.
