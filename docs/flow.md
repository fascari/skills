# Task flow

Not sure which step you are in? Invoke `which-skill` and describe the situation.

```mermaid
flowchart LR
    W([which-skill]) -.-> T
    T[Task] -->|unclear| C[clarify-task]
    T -->|several demoable behaviors| P[plan-delivery]
    T -->|clear| I[implement-task]
    C -->|one behavior| I
    C -->|several| P
    P --> I
    I --> V[verify-change]
    V --> R[review-change]
    R -->|blockers| I
    R -->|approved| K[committing-changes]
```

`clarify-task` saves the agreed spec, then sends a task with one demoable behavior to `implement-task` and one with several to `plan-delivery`. After implementation, `verify-change` runs only when the change has runtime behavior the tests cannot show, and nothing is committed until you run `committing-changes`.
