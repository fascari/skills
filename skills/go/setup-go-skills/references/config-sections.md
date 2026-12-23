# Config sections

The two sections `setup-go-skills` writes, in the shape to use. The `## Go` section is a parser contract: `go-gates` reads it by label (`CI checks:`, `CI sources:`, `Doc comments:`, `Domains:`, `Waivers:`, `Updated:`), so keep each label and bullet form exactly as shown. Each CI check is run as written from the module root, so record a command with real paths and no `<placeholder>`; `go-gates` stops with a usage error on one.

## Repository config section

```markdown
## Go
Go version: <from go.mod>
CI checks:
- <command that runs locally, from the module root> (CI: <file:line>)
- CI only: <name> (CI: <file:line>), <why it cannot run here>
CI sources: <the CI files the checks were read from, space separated>
Test: <the project's test command>
golangci config: <project | user | none, so go-gates uses the kit default>
Mocks: <generated with mockery or mockgen | written by hand>
Doc comments: <required by the linter, when the project's own linter demands them on exported names. Otherwise leave the line out>
Domains: <directories that hold one domain each, space separated, or none. Leave out the composition root, and the whole line under internal/app/>
Waivers:
- <S7 or a linter name>: <the convention>, per <file:line>
Updated: <date>
```

## IDE section

```markdown
## IDE
JetBrains MCP: <http://127.0.0.1:<port>/stream | none>
Access: MCP when the session has the tools, else JSON-RPC over HTTP through `go-gates ide`
Inspections: get_file_problems with errorsOnly false on each changed file
Updated: <date>
```
