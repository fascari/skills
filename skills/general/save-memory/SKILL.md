---
name: save-memory
description: Save a fact, decision or finding worth keeping across sessions as a note outside the repository, updating an existing note on the same subject instead of duplicating it. Invoke when you want something remembered, in any harness, with or without built-in memory.
disable-model-invocation: true
---

# Save memory

Write what the user asks to keep as one note per subject in `<memory>/<repo>/notes/`, where `<memory>` is `$AI_MEMORY_HOME` when set and `~/.ai-memory` otherwise, and `<repo>` is the repository name without the owner. Outside a repository, use the topic the user names.

1. **Pick what to keep.** Ask which point when the request is vague. Keep only what the code and git history do not show: a business rule, the reason for a decision, how an external system behaves, evidence that settled a debate. Leave out session narrative and anything a file already says, and link to that file instead.
2. **Find an existing note.** List `notes/` and search it for the subject's key terms. When a note covers the subject, update it: correct what changed, add the new point, bump `updated`. A fact that replaced an old one replaces it in the text, with the old one kept only when the change itself matters.
3. **Write.** Otherwise create `notes/<slug>.md`, the slug a short claim in kebab case, such as `loan-renewal-resets-due-date.md`:

```markdown
---
title: <the claim in a sentence fragment>
tags: [<area>, <system>]
created: <YYYY-MM-DD>
updated: <YYYY-MM-DD>
status: active
type: permanent
project: <repo>
---

# <title>

<the fact or decision in a few sentences, stated so it reads correctly without this session>

## Evidence
<file and line, command output, ticket or link it came from, with the date checked>

## Related
<[[other-note]] links, when any>
```

4. **Report** the path and whether the note was created or updated.

To recall, the user asks, and the agent searches `notes/` for the subject. Nothing loads the notes on its own.

Done when the point lives in exactly one note under `notes/`, that note names its evidence, and nothing was written inside the repository.
