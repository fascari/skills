#!/usr/bin/env bash
# Runs the JetBrains get_file_problems inspection on files through plain JSON-RPC over HTTP.
# Use this instead of loading the IDE as an MCP server: managed Claude Code settings may allow
# only listed MCP URLs, so the IDE server is never loaded into the session even when registered.
#
# Usage: ide-problems.sh --url http://127.0.0.1:<port>/stream --project <abs project root> <file>...
# Files are paths relative to the project root. The server may answer each request with a JSON
# body or with a server-sent event stream, and both are read.
# Exit 0 when every file has no problem, 1 when any file reports one, 2 when the server cannot
# be reached, answers with an HTTP error or a body that cannot be read, or a call fails.
set -uo pipefail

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

tmp=$(mktemp -d "${TMPDIR:-/tmp}/ide-problems.XXXXXX")
trap 'rm -rf "$tmp"' EXIT
headers="$tmp/headers" body="$tmp/body"
accept=(-H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream')

# post TIMEOUT DATA [extra curl args]: writes the response body to $body and fails on a
# transport error or any HTTP status outside 2xx.
post() {
  local timeout="$1" data="$2"; shift 2
  local code
  code=$(curl -s -m "$timeout" -o "$body" -D "$headers" -w '%{http_code}' "${accept[@]}" "$@" -d "$data" "$url") || return 3
  [[ "$code" == 2?? ]] || { echo "IDE server answered HTTP $code at $url" >&2; return 4; }
}

# message ID: prints the JSON-RPC message with that id from $body, whether the server answered
# with a plain JSON body or with an event stream of "data:" lines.
message() {
  python3 - "$body" "$1" <<'PY'
import json, sys
raw = open(sys.argv[1], encoding="utf-8", errors="replace").read()
want = int(sys.argv[2])

def messages(text):
    stripped = text.lstrip()
    if stripped.startswith(("{", "[")):
        data = json.loads(stripped)
        return data if isinstance(data, list) else [data]
    found, buf = [], []
    for line in text.splitlines() + [""]:
        if line.startswith("data:"):
            buf.append(line[5:].lstrip())
        elif line == "" and buf:
            found.append(json.loads("\n".join(buf)))
            buf = []
    return found

try:
    for m in messages(raw):
        if isinstance(m, dict) and m.get("id") == want:
            print(json.dumps(m))
            sys.exit(0)
except ValueError:
    pass
sys.exit(3)
PY
}

init='{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"go-gates","version":"1"}}}'
post 10 "$init"
case $? in
  0) ;;
  3) echo "IDE server not reachable at $url, is the IDE open with its MCP server enabled?" >&2; exit 2 ;;
  *) exit 2 ;;
esac
session=$(grep -i '^mcp-session-id:' "$headers" | tr -d '\r' | awk '{print $2}')
if [[ -z "$session" ]]; then
  echo "IDE server returned no mcp-session-id" >&2
  exit 2
fi
post 10 '{"jsonrpc":"2.0","method":"notifications/initialized"}' -H "mcp-session-id: $session" || exit 2

status=0 id=1
for file in "$@"; do
  id=$((id + 1))
  request=$(python3 -c 'import json,sys; print(json.dumps({"jsonrpc":"2.0","id":int(sys.argv[1]),"method":"tools/call","params":{"name":"get_file_problems","arguments":{"filePath":sys.argv[2],"errorsOnly":False,"timeout":60000,"projectPath":sys.argv[3]}}}))' "$id" "$file" "$project")
  post 120 "$request" -H "mcp-session-id: $session" || { echo "ERROR $file  call failed" >&2; exit 2; }
  reply=$(message "$id") || { echo "ERROR $file  the IDE response could not be read" >&2; exit 2; }
  line=$(python3 -c '
import json,sys
d=json.loads(sys.argv[1])
if "error" in d:
    print("ERROR", json.dumps(d["error"])); sys.exit()
result=d.get("result", {})
text="".join(c.get("text","") for c in result.get("content",[]))
if result.get("isError"):
    print("ERROR", text); sys.exit()
try:
    problems=json.loads(text).get("errors",[])
except ValueError:
    print("ERROR", "the inspection result is not JSON: " + text[:200]); sys.exit()
print("PASS" if not problems else "FAIL", json.dumps(problems) if problems else "")
' "$reply") || { echo "ERROR $file  the IDE response could not be read" >&2; exit 2; }
  case "$line" in
    PASS*) echo "PASS  $file" ;;
    FAIL*) echo "FAIL  $file  ${line#FAIL }"; status=1 ;;
    *) echo "ERROR $file  ${line#ERROR }" >&2; exit 2 ;;
  esac
done
exit "$status"
