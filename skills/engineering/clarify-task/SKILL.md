---
name: clarify-task
description: Clarify an ambiguous ticket, feature or design before implementation. Read the project first, then resolve decisions about behavior, scope, verification and test points with the user.
disable-model-invocation: true
---

# Clarify task

1. Read the request and inspect the relevant project instructions, code and tests. Use the project's terms. Answer questions from existing evidence before asking the user.
2. Ask one consequential question at a time. Start with the decision that most affects behavior or scope. Give your recommended answer and the tradeoff. Resolve follow-up questions only if the answer affects what must be built or verified.
3. Propose the test points: the public boundaries where tests will observe the behavior. Prefer existing boundaries and as few as possible. Give each a one-line note on what it catches and what it misses, and confirm them with the user.
4. Summarize the agreed outcome, acceptance criteria, scope boundaries, test points and how to verify the behavior. Surface any unresolved decision that still blocks implementation. Keep the summary in the conversation unless the user asks for a file.

Done when the user confirms the outcome, acceptance criteria and test points, or can see exactly which decision blocks the work. Start `implement-task` once the work is clear. Use `plan-delivery` first if the work needs several sessions.

Source: [Grill with docs](https://www.aihero.dev/skills-grill-with-docs), [To spec](https://www.aihero.dev/skills-to-spec).
