---
name: verify-change
description: Verify a change by running it. Bring up the project's real stack, drive the changed behavior through its entry point, compare state before and after, and record a rerunnable flow with PASS or FAIL evidence. Load after implementing a change whose runtime behavior tests cannot show.
---

# Verify change

Passing tests do not prove the feature works. Run the change the way a user or a caller would, record the flow so anyone can run it again, and show the evidence. When the user asks only for the flow, stop after writing it at step 4.

1. **Scope.** Read the diff and the acceptance criteria. List the entry points the change touches and the state it should alter. Ask if either is unclear.
2. **Find the recipe.** Read `AGENTS.md`, the README, the task runner and any compose file for how to start each service in the flow, how to check it is healthy, which local auth it accepts and how to inspect state (database, read API or snapshot endpoint). Follow a verify recipe the repo already has. Assume no port, host or credential.
3. **Bring up the stack.** Start each service and poll its readiness before any scenario. If one does not come up, stop and report which and why. Never run scenarios against a partial stack.
4. **Discover fixtures and write the flow.** Query the live system for the real ids and records each scenario needs, and use them in place of placeholders. Preparing data is the agent's job, never the user's. Write `verify.md` in the shape of `references/verify-file.md` in the feature's work folder, `<memory>/<repo>/specs/<feature>/`, where `<memory>` is `$AI_MEMORY_HOME` or `~/.ai-memory`. Name it `verify-<NN>.md` for an issue, since issues of one feature are verified separately, and `verify.md` otherwise. Without a spec, name the feature after the task. Never write it inside the repository.
5. **Seed only on a proven local target.** Prefer state that already exists. When a precondition has none, seed only after confirming every database and upstream host resolves to a local container or compose service. Use the project's sanctioned write channel (a console script, an admin flow, the application's own functions) and not ad hoc SQL. List each row you created in the `Seed` section of the verify file. Take the baseline snapshots after seeding, so each diff shows only the action under test. Delete exactly the listed rows at the end, unless the user asks to keep them, and say so in the report. If any host is remote, shared, staging or production, do not seed and report the missing state.
6. **Run the scenarios.** For each one, snapshot the state, fire the request through the real entry point with a unique request id (add a timestamp), snapshot again and compare with the expected change. Apart from the seed, the action under test is the only mutation. Use the project's documented local auth literally and never mask it. Never invent a credential, and ask the user when local access needs a real secret.
7. **Report.** Fill each scenario's result and the report in `verify.md`, with the redacted output as evidence. Name the assertion behind each failure and leave the fix to the implementer. When the task is an issue of a saved spec, append one dated line with the overall result and the path to `verify.md` under that issue's `## Comments`. Give the user the overall result and the failures in the conversation.

Done when the verify file exists outside tracked files, every acceptance criterion maps to a scenario with a result backed by output, the whole stack was up for the run, and every seeded row was removed or kept at the user's request.

Source: [How the Claude Code team thinks about verification](https://claude.dev/blog/how-the-claude-code-team-thinks-about-verification.md).
