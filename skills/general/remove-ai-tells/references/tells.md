# AI tells

Apply to prose. Leave code, identifiers, paths and quoted output untouched.

## Words

Replace the stock word with the plain one, or cut it when the sentence works without it.

| Stock word or phrase | Use |
|---|---|
| leverage, utilize | use |
| streamline | simplify |
| robust | reliable, or say what it withstands |
| seamless, cutting-edge, state-of-the-art, game-changer | cut, or name the concrete property |
| holistic, synergy, paradigm, tapestry, landscape | cut, or name the thing |
| empower, foster | let, help, build |
| delve into | look at, examine |
| enhance | improve |
| crucial, pivotal, key (before a noun), valuable | cut, or say why it matters |
| highlight, underscore, showcase (verbs) | show |
| testament to | shows |
| additionally | also, or cut |
| in order to | to |
| due to the fact that | because |
| prior to, subsequent to | before, after |
| a number of, a wide range of | several, many |
| it is worth noting that, it is important to note that, please note that | cut the phrase, keep the content |
| needless to say, at the end of the day, moving forward, at its core, fundamentally | cut |
| first and foremost, last but not least | first, finally |

Treat close synonyms the same way. Keep a listed word when its literal meaning is the one intended, such as `key` for a cryptographic key.

## Punctuation

- Replace em dashes (U+2014) and double hyphens used as dashes with a comma, a period or a rewrite. Use a hyphen in place of an en dash (U+2013) in prose.
- Keep hyphens in compound words and identifiers.
- Collapse repeated punctuation (`...`, `!!!`) to one mark.
- Replace every semicolon in prose with a connector (`and`, `but`, `because`, `so`, `while`) or a full stop. Keep semicolons only in code.
- When a colon joins two clauses, use a connector instead. Keep colons that introduce a list, a label or a time.
- Use straight quotes.

## Emojis and icons

Remove emojis and shortcodes such as `:warning:`. Turn a status icon into a word: `Warning:`, `High`, `Medium`, `Low`. Use `-` for arrow bullets. Use `[x]` for a check mark in a checklist.

## Formatting

- `-` for unordered lists.
- Sentence case for headings, `##` and `###` levels, no skipped levels.
- Bold only for UI labels or a term on first use, never for whole phrases.
- Prose or a table for a list of bold labels followed by colons.
- Tables with matching column counts.

## Line of reasoning

Write prose as an argument the reader can follow, where each sentence builds on the one before.

- Join short sentences when the connection between them is real, in one sentence that states it: cause (`because`, `since`), consequence (`so`, `which means`), contrast (`but`, `although`), condition (`if`, `unless`) or sequence (`then`, `after`).
- Keep a short sentence only when it carries a point the reader must not miss, at most one per paragraph.
- Replace fragments used for emphasis ("None.", "Not quite.") with a full sentence that gives the reason.
- Turn a run of standalone claims into a chain: the claim, why it holds, and what follows from it.

| Before | After |
|---|---|
| The cache is stale. Requests fail. We restart the service. | Requests fail because the cache is stale, so we restart the service. |
| It works. But it is slow. Too slow for production. | It works, but it is too slow for production because every call rebuilds the index. |

## Prose patterns

| Pattern | Fix |
|---|---|
| Inflated significance ("plays a vital role", "marks a pivotal moment") | State the fact |
| Trailing `-ing` clauses that add commentary ("..., ensuring reliability") | Cut, or make it its own sentence with evidence |
| Promotional tone | Neutral description |
| Vague attribution ("experts say", "it is widely believed") | Name the source, or cut |
| "serves as", "stands as" instead of "is" | Use "is" |
| "Not only X but also Y", "It's not X, it's Y" | Say Y directly |
| Lists of exactly three by habit | Keep the items that are real |
| Chatbot artifacts ("Great question", "I hope this helps", "Let me know if", "Certainly!") | Cut |
| Knowledge-cutoff disclaimers | Cut, or state what is unknown |
| Stacked hedges ("might potentially", "could possibly") | One hedge, only where uncertainty is real |
| Generic upbeat closings ("the future looks bright") | Cut, or end on the last concrete point |
| Signposting ("Let's dive in", "Here's the thing") | Cut |
| Synonym cycling for the same concept | Repeat the one precise term |
| False ranges ("from X to Y" with no scale between them) | List the items |
| Passive voice that hides the actor ("it was decided") | Name the actor |

## Audit pass

Read each paragraph and check:

- No semicolons remain in prose.
- Each sentence connects to the previous one through its reasoning, and no run of short, disconnected sentences remains.
- Sentence lengths vary. Long sentences chained with `so` and `which means` are a tell too, so split a chain that carries more than two steps.
- Consecutive sentences start with different words.
- Paragraphs do not all follow one template.
- Compared items get the words they deserve, not equal space.
- At most one filler phrase per paragraph, preferably none.
- Contractions appear where the register is informal or semi-formal.
- The text takes a position where the author has one, instead of balancing every point.

Edit flagged passages at sentence level and keep the paragraph structure.
