# Sources

Every skill paraphrases published work without copying any passage, and each one ends with a short list of the works it draws on. This page collects all of them, grouped by type.

## Books

| Reference | Used in |
|---|---|
| Ousterhout, John. *A Philosophy of Software Design*. Yaknyam Press, 2018. | `codebase-design`, `go-style` |
| Martin, Robert C. *Clean Code: A Handbook of Agile Software Craftsmanship*. Prentice Hall, 2008. | `codebase-design`, `go-style` (comments) |
| Martin, Robert C. *Clean Architecture: A Craftsman's Guide to Software Structure and Design*. Prentice Hall, 2017. | `go-service-architecture` |
| Evans, Eric. *Domain-Driven Design: Tackling Complexity in the Heart of Software*. Addison-Wesley, 2003. | `go-service-architecture` |
| Beck, Kent. *Test Driven Development: By Example*. Addison-Wesley, 2002. | `go-testing` |
| Khorikov, Vladimir. *Unit Testing Principles, Practices, and Patterns*. Manning, 2020. | `go-testing` |

## Style guides and official documentation

| Reference | Used in | License note |
|---|---|---|
| Uber Technologies. [Uber Go Style Guide](https://github.com/uber-go/guide/blob/master/style.md). | `go-style`, `go-errors`, `go-concurrency` | Apache 2.0 |
| Google. [Google Go Style Guide](https://google.github.io/styleguide/go/). | `go-style`, `go-testing` | Not checked |
| The Go Authors. [Effective Go](https://go.dev/doc/effective_go). | `go-style`, `go-errors`, `go-concurrency` | Not checked |
| The Go Authors. [Go wiki: Test Comments](https://go.dev/wiki/TestComments), including "Identify the Input". | `go-testing` | Not checked |
| mockery maintainers. [mockery documentation](https://vektra.github.io/mockery/). | `go-testing` | Not checked |
| [Agent Skills](https://agentskills.io/) specification. | the structure and descriptions of every skill | Not checked |

## Articles

| Reference | Used in |
|---|---|
| Gerrand, Andrew. ["Share Memory By Communicating"](https://go.dev/blog/share-memory-by-communicating). The Go Blog, 2010. | `go-concurrency` |
| Cheney, Dave. ["Don't just check errors, handle them gracefully"](https://dave.cheney.net/2016/04/27/dont-just-check-errors-handle-them-gracefully). 2016. | `go-errors` |
| Kennedy, Bill. ["Design Philosophy On Packaging"](https://www.ardanlabs.com/blog/2017/02/design-philosophy-on-packaging.html). Ardan Labs, 2017. | `go-design` |
| Kennedy, Bill. ["Package Oriented Design"](https://www.ardanlabs.com/blog/2017/02/package-oriented-design.html). Ardan Labs, 2017. | `go-design`, `go-service-architecture` |
| Beck, Kent. "How deep are your unit tests?" Answer on Stack Overflow, 2008. | `go-testing` |
| Beams, Chris. ["How to Write a Git Commit Message"](https://cbea.ms/git-commit/). 2014. | `committing-changes` |
| Osmani, Addy. ["How the Claude Code team thinks about verification"](https://claude.dev/blog/how-the-claude-code-team-thinks-about-verification.md). 2026. | `verify-change` |
| Google. ["The Standard of Code Review"](https://google.github.io/eng-practices/review/reviewer/standard.html) and ["Navigating a CL in review"](https://google.github.io/eng-practices/review/reviewer/navigate.html). Google Engineering Practices. | `review-change` |
| [Conventional Comments](https://conventionalcomments.org/). | `review-change` |
| Wikipedia contributors. ["Signs of AI writing"](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing). Wikipedia. | `remove-ai-tells` |

## Skill sets and tools

| Reference | Used in | License note |
|---|---|---|
| Pocock, Matt. [AI Skills for Real Engineers](https://www.aihero.dev/skills), [source repository](https://github.com/mattpocock/skills). | `which-skill`, `clarify-task`, `plan-delivery`, `implement-task`, `review-change`, `setup-tracker`, and how the skills are written for agents | MIT |
| blader. [humanizer](https://github.com/blader/humanizer). | `remove-ai-tells` | MIT |

A license marked "Not checked" has not been reviewed, so check it before you reuse any excerpt of that work.
