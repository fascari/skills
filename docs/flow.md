# Task flow

![Task flow: which-skill helps you choose, then clarify-task or plan-delivery when needed, implement-task, optional verify-change, review-change and committing-changes](images/flow.svg)

Not sure which step you are in? Invoke `which-skill` and describe the situation. It names the skill to run next.

- `clarify-task` saves the agreed spec.
- `plan-delivery` gives each repository its own issue, to run from a session opened there.
- `verify-change` runs only when the change has runtime behavior the tests cannot show.
- Nothing is committed until you run `committing-changes`.
