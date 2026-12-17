---
name: plan-delivery
description: Turn agreed requirements into a spec and a set of issues when the work holds more than one behavior a user can demo on its own. Defines acceptance criteria and test points, then splits the work into independently verifiable issues with real blocking edges.
disable-model-invocation: true
---

# Plan delivery

1. Start from the agreed requirements or existing ticket, and from the `spec.md` that `clarify-task` saved when there is one. Check the relevant repo instructions, code and tests. If a missing decision changes the outcome, stop and suggest `clarify-task` before planning.
2. **Spec.** State the problem, the intended behavior, acceptance criteria, the decisions the implementer needs and what is out of scope. Agree the test points as in `clarify-task` step 3. Extend a saved spec rather than writing a second one.
3. **Issues.** Split the work by observable behavior, not by layer. Put any preparatory refactor first, so the feature change stays small. Make the first issue a narrow path that works end to end. Give each issue one behavior a user can demo, which also keeps it small enough for one fresh session. When a behavior touches several repositories, give each repository its own issue, because a session loads the instructions and memory of the repository it was opened in. Put the side that provides a contract first and block the consumer on it. For a wide mechanical refactor that touches many call sites, sequence it as expand (add the new form beside the old), migrate in batches, then contract (remove the old form).
4. Present the issues as a numbered list with title, blocked by, what it delivers and how to verify it. Ask whether the granularity and the blocking edges are right, and revise until the user approves.
5. **Publish.** Read the `## Tracker` section of `~/.config/agent-skills/repos/<owner>-<repo>.md` of the repository this session was opened in, and no other. For a tracker, show the destination and the exact text of each item, wait for an explicit yes, then create the spec where the section says and one issue per item, blockers first, with native blocking links where the tracker has them. Issues that only split one behavior by repository are local Markdown files in each repository's own work folder, `<memory>/<repo>/specs/<feature>/issues/`, whatever any tracker says, and the single tracker item links to them, because they serve sessions rather than the team. Another repository's `## Tracker` section does not apply to them and may be missing. Otherwise write local Markdown in `<memory>/<repo>/specs/<feature>/`, where `<memory>` is `$AI_MEMORY_HOME` or `~/.ai-memory`, and suggest the `setup-tracker` skill when the section is missing:
   - `spec.md`: the spec from step 2, dated, noting that its state may have moved on, linking the source ticket and decisions instead of copying them.
   - `issues/NN-<slug>.md`: one file per issue, numbered from `01` in dependency order across repositories, never one combined file. An issue for another repository goes in that repository's work folder, `<memory>/<other-repo>/specs/<feature>/issues/`, so a session opened there finds it, and its `Spec:` line gives the spec's path, or its tracker link when the spec lives in a tracker. The spec stays only in this repository's folder or tracker item and lists where each issue is.

```markdown
# NN: <title>
Status: open
Repository: <name and path>
Spec: <path of spec.md, or the tracker link when the spec lives there>
Blocked by: <NN, NN, or none>

## Delivers
<the behavior that works when this issue is done>

## Verify
<the test point or check that proves it>

## Comments
```

6. Hand back one command per issue for a fresh session opened in that issue's repository, such as `implement-task` with `<feature> issue 01`, and say which can run in parallel. Only issues in different repositories run in parallel, since each session works in its repository's main checkout on its own branch. Issues in the same repository run one after another.

Done when the user approved the issues, the spec and every issue are published, and a fresh session could load one issue and the spec, tell what is in scope and verify it.

Sources: [To spec](https://www.aihero.dev/skills-to-spec), [To tickets](https://www.aihero.dev/skills-to-tickets), [Handoff](https://www.aihero.dev/skills-handoff).
