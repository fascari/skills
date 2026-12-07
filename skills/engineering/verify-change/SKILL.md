---
name: verify-change
description: Verify a change by running it. Bring up the project's real stack, drive the changed behavior through its entry point, compare state before and after, and report PASS or FAIL with evidence. Load after implementing a change whose runtime behavior tests cannot show.
---

# Verify change

Passing tests do not prove the feature works. Run the change the way a user or a caller would, and show the evidence.

1. **Scope.** Read the diff and the acceptance criteria. List the entry points the change touches and the state it should alter. Ask if either is unclear.
2. **Find the recipe.** Read `AGENTS.md`, the README, the task runner and any compose file for how to start each service in the flow, how to check it is healthy, which local auth it accepts and how to inspect state (database, read API or snapshot endpoint). Follow a verify recipe the repo already has. Assume no port, host or credential.
3. **Bring up the stack.** Start each service and poll its readiness before any scenario. If one does not come up, stop and report which and why. Never run scenarios against a partial stack.
4. **Discover fixtures.** Query the live system for the real ids and records each scenario needs, and use them in place of placeholders. Preparing data is the agent's job, never the user's.
5. **Seed only on a proven local target.** Prefer state that already exists. When a precondition has none, seed only after confirming every database and upstream host resolves to a local container or compose service. Use the project's sanctioned write channel (a console script, an admin flow, the application's own functions) and not ad hoc SQL. List each row you created and delete exactly those at the end. If any host is remote, shared, staging or production, do not seed and report the missing state.
6. **Run the scenarios.** For each one, snapshot the state, fire the request through the real entry point with a unique request id (add a timestamp), snapshot again and compare with the expected change. The action under test is the only mutation. Use the project's documented local auth literally and never mask it. Never invent a credential, and ask the user when local access needs a real secret.
7. **Report in the conversation.** Give a table with the scenario, fixture, command, expected result, actual result and PASS or FAIL, with the commands and their redacted output as evidence. Name the assertion behind each failure and leave the fix to the implementer. Write a file only when asked, and mark it local only, since it holds connection details and real ids.

Done when every acceptance criterion maps to a scenario with a result backed by output, the whole stack was up for the run, and every seeded row was removed.

Source: [How the Claude Code team thinks about verification](https://claude.dev/blog/how-the-claude-code-team-thinks-about-verification.md).
