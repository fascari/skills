#!/usr/bin/env bash
# Deterministic style checks for Go files. Costs no model tokens.
#
# Usage: style-greps.sh [--root DIR] [FILE...]
#   With no FILE, checks the Go files changed against HEAD (staged, unstaged and
#   untracked). Outside a git repo it checks every .go file under --root.
#   Generated files (mocks/, *.pb.go, *.gen.go, "Code generated" header) are skipped.
#
# Output: one line per finding, "HARD|WARN  CODE  file:line  message".
# Exit:   0 when no HARD finding, 1 when at least one HARD finding.
#         WARN lines are advisory and never fail the run.
#
# Compatible with bash 3.2 (macOS default).

set -u

ROOT="."
FILES=()
while [ $# -gt 0 ]; do
  case "$1" in
    --root) ROOT="$2"; shift 2 ;;
    *) FILES+=("$1"); shift ;;
  esac
done
cd "$ROOT" 2>/dev/null || { echo "cannot cd into $ROOT" >&2; exit 2; }

HARD=0
WARN=0
hard() { HARD=$((HARD+1)); printf 'HARD  %-4s %s  %s\n' "$1" "$2" "$3"; }
warn() { WARN=$((WARN+1)); printf 'WARN  %-4s %s  %s\n' "$1" "$2" "$3"; }

changed_files() {
  if git rev-parse --is-inside-work-tree >/dev/null 2>&1 && git rev-parse HEAD >/dev/null 2>&1; then
    { git diff --name-only --diff-filter=AMR HEAD; git ls-files --others --exclude-standard; } | sort -u
  else
    find . -type f -name '*.go' -not -path './vendor/*' | sed 's|^\./||' | sort -u
  fi
}

if [ ${#FILES[@]} -eq 0 ]; then
  while IFS= read -r f; do FILES+=("$f"); done < <(changed_files)
fi

TESTS=()
PROD=()
if [ ${#FILES[@]} -gt 0 ]; then
  for f in "${FILES[@]}"; do
    case "$f" in *.go) ;; *) continue ;; esac
    [ -f "$f" ] || continue
    case "$f" in
      */mocks/*|*.pb.go|*.gen.go|*_gen.go|vendor/*|*/vendor/*) continue ;;
    esac
    head -5 "$f" | grep -q 'Code generated' && continue
    case "$f" in
      *_test.go) TESTS+=("$f") ;;
      *) PROD+=("$f") ;;
    esac
  done
fi

ALL=()
[ ${#PROD[@]} -gt 0 ] && ALL+=("${PROD[@]}")
[ ${#TESTS[@]} -gt 0 ] && ALL+=("${TESTS[@]}")

if [ ${#ALL[@]} -eq 0 ]; then
  echo "style-greps: no Go files to check"
  exit 0
fi

# scan MODE CODE REGEX MESSAGE FILE...  (MODE is hard or warn)
scan() {
  local mode="$1" code="$2" re="$3" msg="$4"; shift 4
  [ $# -gt 0 ] || return 0
  local line
  while IFS= read -r line; do
    [ -n "$line" ] || continue
    local loc="${line%%:*}"
    local rest="${line#*:}"
    local num="${rest%%:*}"
    "$mode" "$code" "$loc:$num" "$msg"
  done < <(grep -nHE -- "$re" "$@" 2>/dev/null)
}

# S1 file names carry no underscores except the _test.go suffix
for f in "${ALL[@]}"; do
  base="$(basename "$f" .go)"
  base="${base%_test}"
  case "$base" in *_*) hard S1 "$f" "file name has an underscore; concatenate words" ;; esac
done

# S2 forbidden test file names
for f in "${ALL[@]}"; do
  case "$(basename "$f")" in
    export_test.go|*_internal_test.go) hard S2 "$f" "forbidden test file name; test whitebox in the same package instead" ;;
  esac
done

if [ ${#TESTS[@]} -gt 0 ]; then
  # S3 testify assert in plain tests
  scan hard S3 '\bassert\.[A-Z][A-Za-z]*\(' "use require, assert lets the test continue after a failure" "${TESTS[@]}"
  # S6 single-line table rows
  scan hard S6 '^[[:space:]]*\{[[:space:]]*name:.*\},?[[:space:]]*$' "table row must be a multiline literal" "${TESTS[@]}"
  # S7 hand-written doubles
  scan hard S7 '^[[:space:]]*(type[[:space:]]+)?(fake|stub|mock)[A-Za-z0-9_]*[[:space:]]+struct[[:space:]]*\{' "hand-written test double; generate the mock" "${TESTS[@]}"
  # S9 ticket ids in test names
  scan warn S9 'func Test[A-Za-z0-9_]*[A-Z]{2,}-?[0-9]{3,}|t\.Run\("[^"]*[A-Z]{2,6}-[0-9]{2,6}' "ticket id in a test name; name the behavior" "${TESTS[@]}"
  # S10 bare integer keys
  scan warn S10 '\b[A-Za-z]*(ID|Id):[[:space:]]*[1-9][0-9]*[[:space:]]*[,}]' "bare integer key; use a named constant or factory output" "${TESTS[@]}"
  # S5 time.Now in tests
  scan warn S5 'time\.Now\(\)' "time.Now in a test; inject the clock" "${TESTS[@]}"
  # S4 time.Sleep in unit tests (files without the integration tag)
  for f in "${TESTS[@]}"; do
    head -5 "$f" | grep -q 'go:build integration' && continue
    scan warn S4 'time\.Sleep\(' "time.Sleep in a unit test; use a signal or injected clock" "$f"
  done
fi

if [ ${#PROD[@]} -gt 0 ]; then
  # S8 os.Exit and log.Fatal outside package main
  for f in "${PROD[@]}"; do
    pkg="$(grep -m1 -E '^package ' "$f" | awk '{print $2}')"
    [ "$pkg" = "main" ] && continue
    scan hard S8 '\bos\.Exit\(|\blog\.Fatal(f|ln)?\(' "exit outside package main skips deferred cleanup; return an error" "$f"
  done
  # S11 package doc comments
  scan warn S11 '^// Package [a-z]' "package doc comment; the package name is the documentation" "${PROD[@]}"
fi

# S12 legacy idioms (confirm go.mod version allows the replacement)
scan warn S12 'wg\.Add\(1\)|interface\{\}|errors\.As\(|sort\.Slice\(|time\.Now\(\)\.Sub\(|for [a-z]+ := 0; [a-z]+ < ' "legacy idiom; see go-modern and check go.mod version" "${ALL[@]}"
# S13 collapsed one-line bodies (may also match struct literals, read the hit)
scan warn S13 'func[^{]*\{[^}]+\}\)?[,)]*$' "body collapsed onto the signature line" "${ALL[@]}"

echo "style-greps: ${HARD} hard, ${WARN} warn, ${#ALL[@]} file(s) checked"
[ "$HARD" -eq 0 ]
