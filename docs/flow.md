# Task flow

```mermaid
flowchart LR
    T[Task] -->|unclear| C[clarify-task]
    T -->|multi-session| P[plan-delivery]
    T -->|clear| I[implement-task]
    C --> I
    P --> I
    I --> R[review-change]
    R -->|blockers| I
```

An unclear task that turns out to span sessions goes from `clarify-task` to `plan-delivery`. Nothing is committed until you do it.
