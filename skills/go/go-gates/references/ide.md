# IDE inspections

When the `## IDE` section of `~/.config/agent-skills/user.md` names a JetBrains MCP server and the IDE has the changed code open (never in a pull request review of another branch), run `get_file_problems` with `errorsOnly: false` on every changed file and treat each warning as a finding. `lint_files` drops findings below warning level, so it does not replace this.

Reach the IDE in this order:

1. **Through MCP,** when the session has the IDE's tools.
2. **Through JSON-RPC over HTTP,** when it doesn't, if the server answers. Managed Claude Code settings can allow only listed MCP URLs, so the IDE server may be registered yet never load into the session, while its URL still answers plain HTTP. A missing tool is therefore no reason to skip. `scripts/ide-problems.sh` runs the inspection this way:

```bash
bash <skill-dir>/scripts/ide-problems.sh --url <url from the config> --project <repo root> <changed files>
```

Its exit 0 means every file is clean, 1 that a file has a problem, and 2 that the IDE could not be reached, answered with an HTTP error or sent a body the script could not read, which is a skip, never a pass. It reads JSON and event-stream answers alike. Report the step as skipped only without the config, when it says `JetBrains MCP: none`, or when neither MCP nor JSON-RPC reaches the IDE.
