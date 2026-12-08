---
name: plan-delivery
description: Plan a large feature or multi-session change from agreed requirements. Define acceptance criteria and test points, then split the work into independently verifiable increments with real dependencies.
disable-model-invocation: true
---

# Plan delivery

1. Start from the agreed requirements or existing ticket. Check the relevant repo instructions, code and tests. If a missing decision changes the outcome, stop and suggest `/clarify-task` before planning.
2. State the problem, intended behavior, acceptance criteria and what is out of scope. Record the decisions the implementer needs. Agree the test points as in `clarify-task` step 3.
3. Split the work by observable behavior, not by layer. Put any preparatory refactor first, so the feature change stays small. Make the first increment a narrow path that works end to end. Size each increment to fit one fresh session. For a wide mechanical refactor that touches many call sites, sequence it as expand (add the new form beside the old), migrate in batches, then contract (remove the old form).
4. Present the increments as a numbered list:
   - **Title:** short name
   - **Blocked by:** the increments that must finish first, or none
   - **Delivers:** the behavior that works when it is done
   - **Verify:** the test point or check that proves it
5. Ask whether the granularity and the dependencies are right, and revise until the user approves. Keep the plan in the conversation or the existing ticket. Save a file or publish to a tracker only when the user asks.

Done when the user approved the increments and someone in a fresh session could take the first ready one, tell what is in scope and verify it.

Sources: [To spec](https://www.aihero.dev/skills-to-spec), [To tickets](https://www.aihero.dev/skills-to-tickets).
