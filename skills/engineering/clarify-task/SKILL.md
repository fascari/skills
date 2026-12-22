---
name: clarify-task
description: Clarify an ambiguous ticket, feature or design before implementation. Read the project and earlier notes first, resolve decisions about behavior, scope, verification and test points with the user, then save the agreed spec.
disable-model-invocation: true
---

# Clarify task

Check the repository's `## Tracker` settings before starting. If missing, ask the developer to run `setup-tracker` first.

1. Read the request and inspect the relevant project instructions, code and tests. Use the project's terms. Read what earlier sessions left before asking anything: the ticket's parent and comments, and the notes and work folders under `<memory>/<repo>/`, where `<memory>` is `$AI_MEMORY_HOME` or `~/.ai-memory`, or the location the `## Tracker` section of `~/.config/agent-skills/repos/<owner>-<repo>.md` names. Answer questions from that evidence first. Raise a recorded decision only when the code or the request now contradicts it.
2. Ask one consequential question at a time. Start with the decision that most affects behavior or scope. Give your recommended answer and the tradeoff. Resolve follow-up questions only if the answer affects what must be built or verified.
3. Propose the test points: the public boundaries where tests will observe the behavior, named by the boundary (a route, a client, a handler) rather than by file. Prefer existing boundaries and as few as possible. Give each a one-line note on what it catches and what it misses, and confirm them with the user.
4. Summarize the agreed outcome, acceptance criteria, scope boundaries, test points and how to verify the behavior. Surface any unresolved decision that still blocks implementation.
5. **Save.** Once the user confirms, write the summary to the configured spec destination. For a local spec, use `spec.md` in the feature's work folder. Before any write to a tracker, show the destination and the exact text and wait for an explicit yes. Date it and note that the state may move on. Link the ticket and the notes that settled each decision instead of copying them, and leave out what the ticket already holds. Record decisions and boundaries, since file paths and line numbers go stale first. When the change spans repositories, name each one with its path, the contract between them and the order they merge in.
6. **Next step.** Count the behaviors in the acceptance criteria that a user could demo on their own, and the repositories the change touches. For one behavior in one repository, suggest `implement-task` with `<feature>`. Otherwise suggest `plan-delivery`, which gives each behavior, and each repository it touches, an issue over this spec. Pull requests and session length do not change the count, because the saved spec lets a fresh session pick the work up.

Done when the user confirms the outcome, acceptance criteria and test points, the spec is saved and the next command is named, or the user can see exactly which decision blocks the work.

Source: [Grill with docs](https://www.aihero.dev/skills-grill-with-docs), [To spec](https://www.aihero.dev/skills-to-spec), [To tickets](https://www.aihero.dev/skills-to-tickets).
