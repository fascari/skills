# Task flow

Not sure which step you are in? Invoke `which-skill` and describe the situation.

```mermaid
flowchart LR
    W([which-skill]) -.-> T
    T[Task] -->|unclear| C[clarify-task]
    T -->|multi-session| P[plan-delivery]
    T -->|clear| I[implement-task]
    C --> I
    P --> I
    I --> V[verify-change]
    V --> R[review-change]
    R -->|blockers| I
    R -->|approved| K[committing-changes]
```

An unclear task that turns out to span sessions goes from `clarify-task` to `plan-delivery`. After implementation, `verify-change` runs only when the change has runtime behavior the tests cannot show, and nothing is committed until you run `committing-changes`.
