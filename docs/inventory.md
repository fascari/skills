# Phase 1 inventory

Source material for the first skill set, classified before any skill is written.

Status: classified from section structure plus a targeted read of the
highest-risk passages. Each source gets a full line-by-line read again when its
skill is authored (Phase 2).

## Treatments

| Treatment | Meaning |
|---|---|
| Script | Mechanically checkable. Lives in `go-gates` as a linter config entry or a script, not as prose. |
| Skill | Judgment the model needs and does not apply by default. Goes in `SKILL.md`. |
| Reference | Needed only by some tasks. Goes in `references/`, loaded on demand. |
| Profile | Opinionated house stack. Opt-in skill, never part of the default install. |
| Cut | The model already does it, or another tool covers it. |

## Finding 1: roughly a third of the rules is a house architecture

`clean-architecture`, `architecture-blueprint`, the layer table in
`package-design`, the HTTP error mapping in `error-handling`, and the factory and
end-to-end sections of `testing` all assume one service layout (domain, use case
per operation, handler per operation, a shared `pkg/` kit, a specific router,
dependency injection framework and mock generator).

That is a valid architecture, but it is not universal Go. Installing it by
default would push a layout onto unrelated projects. These parts become the
opt-in `go-service-architecture` profile.

## Finding 2: much of the style prose is lint configuration

Rules that a linter already enforces should not cost prompt tokens. Candidates
for `go-gates`: predeclared identifiers, `init()` and mutable globals, forced
type assertions, interface compliance checks, import grouping, error comparison
with `errors.Is` and `errors.As`, integer narrowing, `os.Exit` outside `main`,
`time.Sleep` and `time.Now` in unit tests, hand-written fake or stub types,
bare integer primary keys in tests, ticket ids in test names.

## Source map

| Source | Size | Treatment | Destination |
|---|---|---|---|
| `go-style` naming, control flow, interfaces, immutability, pure functions, function size | 922 lines total | Skill | `go-style` core |
| `go-style` declaration grouping, comments, doc comments, imports | | Reference, partly Script | `go-style/references/`, lint config |
| `go-style` concurrency (goroutine lifetime, `init`, `os.Exit`) | | Skill and Script | `go-concurrency`, `go-gates` |
| `go-style` final paragraph of the `os.Exit` section | line 910 | Cut | Names specific local projects, not a general rule |
| `testing` FIRST, naming, file placement, table-driven vs individual, assertions, what not to test | 823 lines total | Skill | `go-testing` core |
| `testing` mocks, test data and factories, integration and fixture lifecycle, end-to-end HTTP | | Reference, Profile | `go-testing/references/`, tied to the stack in the profile |
| `testing` "Modern Go in tests" | | Cut | Duplicates the `go-modern` pointer |
| `error-handling` wrapping, silent zero values, narrowing at trust boundaries, error as data | 292 lines total | Skill | `go-errors` core |
| `error-handling` domain error codes, handler mapping, HTTP status table | | Profile | `go-service-architecture` |
| `design-principles` sections 1 to 8 (deep modules, entanglement, extraction, interface comments, design first, tradeoffs, scope) | 243 lines total | Skill, language-agnostic | `engineering/codebase-design` |
| `design-principles` section 9 (function signatures) | | Skill | `go-style` |
| `design-principles` section 10 (poison message at a sequential feed) | | Reference | `go-concurrency`, or cut if too stack-specific |
| `package-design` core principle, forbidden names, dependency direction | 145 lines total | Skill | `go-design` |
| `package-design` layer table and location rules | | Profile | `go-service-architecture` |
| `clean-architecture`, `architecture-blueprint` | 395 and 134 lines | Profile | `go-service-architecture`, with the conformance script |
| `documentation`, `sanitizing-text` | | Out of scope | Not Go; revisit under `engineering/` |
| Skill `writing-modern-go` | 5.6 KB | Skill | `go-modern` |
| Skill `style-gate` | 5 KB | Script | `go-gates` |
| Skill `architecture-gate` and its script | 3 KB | Script | `go-service-architecture` gate |
| Agents `go-implementer`, `go-tester` | | Cut | Review is a skill run by a generic subagent |
| Study notes: channel ownership, race fixtures with build tags, "do not test language semantics" | about 3 KB | Skill | `go-concurrency` |
| Study notes: curriculum plans and research | | Not ported | Specific to a learning project |

## Proposed skill set

| Skill | Category | Default install |
|---|---|---|
| `go-style` | `skills/go/` | yes |
| `go-testing` | `skills/go/` | yes |
| `go-errors` | `skills/go/` | yes |
| `go-concurrency` | `skills/go/` | yes |
| `go-modern` | `skills/go/` | yes |
| `go-design` | `skills/go/` | yes |
| `go-gates` | `skills/go/` | yes |
| `go-review` | `skills/go/` | yes |
| `go-service-architecture` | `skills/go/` | no, opt-in profile |
| `codebase-design` | `skills/engineering/` | yes |
| `clarify-task` | `skills/engineering/` | yes, user-invoked |
| `plan-delivery` | `skills/engineering/` | yes, user-invoked |
| `implement-task` | `skills/engineering/` | yes, user-invoked |
| `review-change` | `skills/engineering/` | yes |
| `verify-change` | `skills/engineering/` | yes |
| `which-skill` | `skills/engineering/` | yes, user-invoked |
| `setup-tracker` | `skills/engineering/` | yes, user-invoked |
| `remove-ai-tells` | `skills/general/` | yes |
| `committing-changes` | `skills/general/` | yes, user-invoked |
| `creating-pull-request` | `skills/general/` | yes, user-invoked |

Budget per skill: description of 300 characters or fewer, `SKILL.md` of about 5 KB
or less, everything else in `references/`.

## Scrub findings

The repository is public and must not name any employer or company.

- No employer, company or product name found in the rules by keyword scan.
- One passage names specific local projects: `go-style` line 910. Cut (see map).
- Examples already use placeholders (`your-org/your-project`, `example`).
- Review during authoring: domain wording in `testing` lines 46 to 48 and 74
  (scenario and entity names that read as a real domain). Rewrite with an
  invented neutral domain.
- The keyword scan used a guessed term list. The real blocklist must come from
  the owner and live outside this repository, so the gate in CI reads it from a
  secret or a local ignored file.

## Attribution

The rules cite or paraphrase published guides (Uber Go Style Guide, Effective Go,
Ousterhout, Kennedy, Martin). Before release, confirm each source's license and
add attribution where it requires one.

## Outcome

All items were resolved while implementing:

1. The blocklist lives outside the repository (see `AGENTS.md`); `scripts/scrub.mjs` reads it and never prints a matched term.
2. `go-service-architecture` is opt-in, enforced by `OPT_IN` in `scripts/lib/skills.mjs`.
3. `design-principles` section 10 survives as `go-concurrency/references/sequential-feed-progress.md`.

Two rules in the sources contradicted each other and were reconciled:

- The old modern-Go table recommended ranging directly over `strings.SplitSeq(...)` and `slices.Sorted(maps.Keys(m))`, while the style rule forbids ranging over a call. `go-modern` assigns the result to a variable first.
- Test fixture files were named `user_fixtures_test.go` while the style rule forbids underscores other than `_test.go`. The skills now use `userfixtures_test.go`.
