#!/usr/bin/env bash
# Runs the JetBrains get_file_problems inspection on files through plain JSON-RPC over HTTP.
# Use this instead of loading the IDE as an MCP server: managed Claude Code settings may allow
# only listed MCP URLs, so the IDE server is never loaded into the session even when registered.
#
# Usage: ide-problems.sh --url http://127.0.0.1:<port>/stream --project <abs project root> <file>...
# Files are paths relative to the project root. Exit 0 when every file has no problem,
# 1 when any file reports one, 2 when the server cannot be reached or a call fails.
set -euo pipefail

url="" project=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --url) url="$2"; shift 2 ;;
    --project) project="$2"; shift 2 ;;
    --) shift; break ;;
    -*) echo "unknown flag $1" >&2; exit 2 ;;
    *) break ;;
  esac
done
if [[ -z "$url" || -z "$project" || $# -eq 0 ]]; then
  echo "usage: ide-problems.sh --url <url> --project <path> <file>..." >&2
  exit 2
fi

headers=$(mktemp)
trap 'rm -f "$headers"' EXIT
accept=(-H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream')

if ! curl -s -m 10 -D "$headers" "${accept[@]}" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"go-gates","version":"1"}}}' \
  "$url" >/dev/null; then
  echo "IDE server not reachable at $url, is the IDE open with its MCP server enabled?" >&2
  exit 2
fi
session=$(grep -i '^mcp-session-id:' "$headers" | tr -d '\r' | awk '{print $2}')
if [[ -z "$session" ]]; then
  echo "IDE server returned no mcp-session-id" >&2
  exit 2
fi
call=(-s -m 120 "${accept[@]}" -H "mcp-session-id: $session")
curl "${call[@]}" -d '{"jsonrpc":"2.0","method":"notifications/initialized"}' "$url" >/dev/null

status=0 id=1
for file in "$@"; do
  id=$((id + 1))
  body=$(python3 -c 'import json,sys; print(json.dumps({"jsonrpc":"2.0","id":int(sys.argv[1]),"method":"tools/call","params":{"name":"get_file_problems","arguments":{"filePath":sys.argv[2],"errorsOnly":False,"timeout":60000,"projectPath":sys.argv[3]}}}))' "$id" "$file" "$project")
  result=$(curl "${call[@]}" -d "$body" "$url") || { echo "FAIL  $file  call failed" >&2; exit 2; }
  line=$(python3 -c '
import json,sys
d=json.loads(sys.argv[1])
if "error" in d:
    print("ERROR", json.dumps(d["error"])); sys.exit()
text="".join(c.get("text","") for c in d["result"].get("content",[]))
if d["result"].get("isError"):
    print("ERROR", text); sys.exit()
problems=json.loads(text).get("errors",[])
print("PASS" if not problems else "FAIL", json.dumps(problems) if problems else "")
' "$result")
  case "$line" in
    PASS*) echo "PASS  $file" ;;
    FAIL*) echo "FAIL  $file  ${line#FAIL }"; status=1 ;;
    *) echo "ERROR $file  ${line#ERROR }" >&2; exit 2 ;;
  esac
done
exit "$status"
