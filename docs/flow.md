# Task flow

Not sure which step you are in? Invoke `which-skill` and describe the situation.

```mermaid
flowchart LR
    W([which-skill]) -.-> T
    T[Task] -->|unclear| C[clarify-task]
    T -->|several behaviors or repos| P[plan-delivery]
    T -->|clear| I[implement-task]
    C -->|one behavior, one repo| I
    C -->|otherwise| P
    P --> I
    I --> V[verify-change]
    V --> R[review-change]
    R -->|blockers| I
    R -->|approved| K[committing-changes]
```

`clarify-task` saves the agreed spec, then sends a task with one demoable behavior in one repository to `implement-task`, and any other to `plan-delivery`, which gives each repository its own issue run from a session opened there. After implementation, `verify-change` runs only when the change has runtime behavior the tests cannot show, and nothing is committed until you run `committing-changes`.
