---
name: codebase-design
description: Language-agnostic design judgment for modules and interfaces. Load when writing or changing code to design a module or interface, decide whether to split or extract it, write interface comments, or review a code design for depth or shallow wrappers.
---

# Codebase design

Design aims to make the system easy to understand and to change. Judge every decomposition by that, not by line count.

## Deep modules

A module (function, type, package) is deep when it hides a lot behind a simple interface. Depth is the main measure of decomposition quality.

```
deep:     response = client.get(url)          // replaces 50 lines of protocol handling
shallow:  def call_do_something(): do_something()   // adds a name, hides nothing
```

Extract when the interface is simpler than the implementation. If the extracted signature is as complex as the body, extraction adds indirection and no relief. Do not extract.

## Entanglement

Two pieces are entangled when understanding one requires reading the other. Merge them when you catch yourself flipping between bodies to follow one logical operation.

- A calls B which calls C, and all three must be held in mind together.
- A hidden side effect appears only by reading callees.
- Correctness depends on a caller's loop invariant, such as monotonically increasing input.

When extraction would create entanglement, keep the code together, or state the invariant in the extracted function's interface comment.

## Extraction guardrails

Extract only when all hold:

1. The interface is simpler than the implementation, so the caller need not read the body.
2. The logic is separable from the caller's context.
3. At least one of: callers reuse it, the body is complex enough to deserve a name, or it forms a meaningful abstraction boundary.

Do not extract single-line wrappers, code that shares mutable state so tightly that it must be read together, or code whose correctness depends on undocumented caller invariants.

```
bad:   save(e) = db.create(e)                  // signature is the implementation
good:  save(e) = db.create(to_model(e))        // hides the domain to model mapping
```

## Interface comments

Comments come in two kinds with opposite defaults.

| Kind | Default | Purpose |
|---|---|---|
| Implementation comment | none, except the why when it is not obvious | explain a surprising decision in a body |
| Interface comment | required when the signature is not enough | let the caller use it without reading the body |

An interface comment states the contract: preconditions, side effects, ordering, format expectations and error semantics. If a new developer would have to read the body to use the function correctly, add one. If the signature alone suffices, add none.

```
// Get returns the item for key, or NotFound if absent.
// The result is a copy; mutating it does not affect the store.
get(key) -> (Item, Error)
```

## Design first, then test

The unit of development is a design unit: a function, a type or a small set of related operations. Design the types, boundaries and contract, implement tens to a few hundred lines, write comprehensive tests, then refactor from what both revealed. Tests validate the design but do not replace it. Writing test by test with no upfront design produces tactical code faster than refactoring can repair it. Tests first is fine once the design is clear, such as a known pattern, a small fix, a bug reproduction, or test points whose interface and contract were agreed beforehand, as `implement-task` requires.

## Balance every tradeoff

Every rule has a point of diminishing returns. A rule that pushes only one way is incomplete.

| Rule | Helps | Stop when |
|---|---|---|
| Smaller functions | less cognitive load | the interface is as complex as the body, or entanglement appears |
| Fewer comments | code explains itself | the signature no longer communicates the contract |
| Tests early | bugs found sooner | design thinking is postponed to make the next test pass |
| More interfaces | decoupling | an interface has one implementation and is never swapped |

## Focus on what matters

Prioritize correctness and clarity of core logic, interface contracts that spare callers the internals, test coverage that enables refactoring, and performance that real users feel. Do not let whether a 10-line function should be 5 lines, or whether a comment could become a longer name, dominate a design. If attention to the minor causes you to miss an entangled decomposition, a missing contract or a performance regression, the system got worse.

## Scope sets specificity

The larger the scope, the more descriptive the name. Top-level functions take short, general names and deeper ones grow more specific. A variable in a one-line scope can be a single letter.

Done when each extraction passes the guardrails, each non-obvious interface has a contract comment, and no wrapper exists that hides nothing.

Sources: *A Philosophy of Software Design* by John Ousterhout and *Clean Code* by Robert C. Martin.
