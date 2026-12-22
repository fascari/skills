# IDE inspections

When the `## IDE` section of `~/.config/agent-skills/user.md` names a JetBrains MCP server and the IDE has the changed code open (never in a pull request review of another branch), run `get_file_problems` with `errorsOnly: false` on every changed file and treat each warning as a finding. `lint_files` drops findings below warning level, so it does not replace this.

Reach the IDE in this order:

1. **Through MCP,** when the session has the IDE's tools.
2. **Through JSON-RPC over HTTP,** when it doesn't, if the server answers. An agent's managed settings can allow only listed MCP URLs, so the IDE server may be registered yet never load into the session, while its URL still answers plain HTTP. A missing tool is therefore no reason to skip. `go-gates ide` (see `SKILL.md` for what `go-gates` stands for) runs the inspection this way:

```bash
go-gates ide --url <url from the config> --project <repo root> <changed files>
```

It prints one PASS or FAIL line per file. Exit 0 means every file is clean, 1 means a file has a problem, and 2 means the inspection was incomplete. It reads JSON and event-stream answers alike. If the IDE choice is missing, ask for `setup-go-skills` first. Report the step as skipped when the settings say `JetBrains MCP: none`, the IDE has a different checkout open, or neither transport reaches it.
