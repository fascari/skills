---
name: remove-ai-tells
description: Remove the marks of AI-generated text from a draft: stock words, em dashes, semicolons, emojis, choppy short sentences, decorative formatting and chatbot phrasing. Load when asked to clean up, humanize or de-AI a text, or before publishing a doc, ticket, commit body or PR description.
---

# Remove AI tells

Edit a draft that already exists. Keep its meaning, facts, real uncertainty, tone and audience. Follow the destination's template and the project's writing conventions where they differ from this skill.

1. **Separate prose from structure.** Edit prose only. Keep code blocks, inline code, commands, paths, identifiers, issue keys, quoted errors, URLs and checklist markers exactly as they are. In HTML, edit visible text and keep markup and attributes.
2. **Apply the rules.** Read `references/tells.md` and apply its sections in order: words, punctuation, emojis, formatting, line of reasoning, then the prose patterns.
3. **Run the audit pass** from the end of `references/tells.md` on every paragraph of prose. Rewrite what still reads as generated.
4. **Check what survived.** Compare with the draft: every requirement, caveat, number, example, link and attribution is still there, and nothing new was claimed. Flag an unsupported claim instead of inventing evidence.
5. **Return the result.** Return the edited text, or write it to the file the user named. Sending or publishing is a separate action.

Done when the prose has no em dash, semicolon, emoji, chatbot phrase or listed word outside its literal meaning. The audit pass ran on every paragraph, code and structured content are unchanged, and the meaning matches the draft.

Sources: [Signs of AI writing](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing) and [humanizer](https://github.com/blader/humanizer) (MIT).
