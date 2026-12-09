#!/usr/bin/env bash
# Deterministic quality gates for a Go change. Costs no model tokens.
#
# Usage: check.sh [--root DIR] [--base REF] [--all] [--race] [--integration] [--no-test]
#                 [--repo-lint CMD] [--waive LIST]
#   --root DIR       project root (default: current directory)
#   --base REF       compare against REF (merge base) instead of HEAD
#   --all            check every package (./...) instead of the changed ones
#   --race           run tests with the race detector
#   --integration    also run tests tagged "integration"
#   --no-test        skip the test gate
#   --repo-lint CMD  the project's own lint command, run from --root; it must pass
#   --waive LIST     comma-separated style codes (S7), golangci linters
#                    (gochecknoglobals), or golangci-lint for the whole gate, that
#                    the project recorded as its convention. A waived gate warns.
#   --added-only     with --base, report style findings only on added lines
#                    (for reviewing a pull request)
#
# Each gate prints its first 40 lines. The full output of every gate is kept in
# the log file named in the summary.
#
# Gates, in order: format, vet, project lint, golangci-lint, style greps, tests.
# golangci-lint uses the project's config, or the kit's golangci.example.yml when
# the project has none, never golangci's bare defaults.
# Output: one PASS, FAIL or SKIPPED line per gate, then a summary.
# Exit:   0 when no gate FAILED, 1 when one did, 2 on a usage error such as an
#         unknown --base ref.
#
# Compatible with bash 3.2 (macOS default).

set -u

ROOT="."; BASE=""; ALLPKGS=0; RACE=0; INTEG=0; NOTEST=0; REPO_LINT=""; WAIVE=""; ADDED_ONLY=0
while [ $# -gt 0 ]; do
  case "$1" in
    --root) ROOT="$2"; shift 2 ;;
    --base) BASE="$2"; shift 2 ;;
    --all) ALLPKGS=1; shift ;;
    --race) RACE=1; shift ;;
    --integration) INTEG=1; shift ;;
    --no-test) NOTEST=1; shift ;;
    --repo-lint) REPO_LINT="$2"; shift 2 ;;
    --waive) WAIVE="$2"; shift 2 ;;
    --added-only) ADDED_ONLY=1; shift ;;
    -h|--help) sed -n '2,30p' "$0"; exit 0 ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
done

SELF_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT" 2>/dev/null || { echo "cannot cd into $ROOT" >&2; exit 2; }
[ -f go.mod ] || { echo "no go.mod in $(pwd); not a Go module root" >&2; exit 2; }

[ "$ADDED_ONLY" -eq 1 ] && [ -z "$BASE" ] && { echo "--added-only needs --base" >&2; exit 2; }

# An unknown --base must stop the run: an empty diff would read as "nothing to check".
if [ -n "$BASE" ]; then
  git rev-parse --verify --quiet "$BASE^{commit}" >/dev/null 2>&1 \
    || { echo "go-gates: --base $BASE is not a commit in $(pwd); fetch it or pass a valid ref" >&2; exit 2; }
  git merge-base "$BASE" HEAD >/dev/null 2>&1 \
    || { echo "go-gates: --base $BASE shares no history with HEAD" >&2; exit 2; }
fi

FAILED=0
LOG="$(mktemp "${TMPDIR:-/tmp}/go-gates.XXXXXX")"
record() { printf '== %s\n%s\n\n' "$1" "${2:-}" >>"$LOG"; }
pass() { printf 'PASS     %s\n' "$1"; }
fail() {
  FAILED=$((FAILED+1)); printf 'FAIL     %s\n' "$1"; record "$1" "${2:-}"
  [ -n "${2:-}" ] && printf '%s\n' "$2" | head -40 | sed 's/^/           /'
}
warngate() {
  printf 'WARN     %s (waived by the project)\n' "$1"; record "$1" "${2:-}"
  [ -n "${2:-}" ] && printf '%s\n' "$2" | head -40 | sed 's/^/           /'
}
skip() { printf 'SKIPPED  %s\n' "$1"; }

# Changed Go files
GOFILES=()
if [ "$ALLPKGS" -eq 0 ]; then
  if [ -n "$BASE" ]; then
    list="$({ git diff --name-only --diff-filter=AMR --merge-base "$BASE"; git ls-files --others --exclude-standard; } 2>/dev/null | sort -u)"
  else
    list="$({ git diff --name-only --diff-filter=AMR HEAD; git ls-files --others --exclude-standard; } 2>/dev/null | sort -u)"
  fi
  while IFS= read -r f; do
    case "$f" in *.go) [ -f "$f" ] && GOFILES+=("$f") ;; esac
  done <<EOF
$list
EOF
  if [ ${#GOFILES[@]} -eq 0 ]; then
    echo "go-gates: no changed Go files, nothing to check (use --all for the whole module)"
    exit 0
  fi
fi

PKGS=()
if [ "$ALLPKGS" -eq 1 ]; then
  PKGS=("./...")
else
  while IFS= read -r d; do PKGS+=("./$d"); done < <(for f in "${GOFILES[@]}"; do dirname "$f"; done | sort -u)
fi

echo "== go-gates :: $(basename "$(pwd)") :: ${#PKGS[@]} package scope(s) =="

# 1 format
if [ "$ALLPKGS" -eq 1 ]; then
  unformatted="$(gofmt -l . 2>&1 | grep -v '^vendor/')"
else
  unformatted="$(gofmt -l "${GOFILES[@]}" 2>&1)"
fi
if [ -z "$unformatted" ]; then pass "format (gofmt)"; else fail "format (gofmt)" "$unformatted"; fi

# 2 vet
if out="$(go vet "${PKGS[@]}" 2>&1)"; then pass "vet"; else fail "vet" "$out"; fi

# 3 project lint, the command the project's CI runs
if [ -n "$REPO_LINT" ]; then
  if out="$(bash -c "$REPO_LINT" 2>&1)"; then pass "lint (project: $REPO_LINT)"; else fail "lint (project: $REPO_LINT)" "$out"; fi
else
  skip "lint (project: no command given, pass --repo-lint)"
fi

# 4 golangci-lint with the project's config, or the kit config when there is none
if command -v golangci-lint >/dev/null 2>&1; then
  cfg=(); label="project config"
  if ! golangci-lint config path >/dev/null 2>&1; then
    cfg=(-c "$SELF_DIR/../golangci.example.yml"); label="kit config"
  fi
  disable=()
  IFS=',' read -r -a waived <<<"$WAIVE"
  for w in ${waived[@]+"${waived[@]}"}; do
    case "$w" in S[0-9]*|golangci-lint|"") ;; *) disable+=(-D "$w") ;; esac
  done
  if out="$(golangci-lint run ${cfg[@]+"${cfg[@]}"} ${disable[@]+"${disable[@]}"} "${PKGS[@]}" 2>&1)"; then
    pass "lint (golangci-lint, $label)"
  elif case ",$WAIVE," in *",golangci-lint,"*) true ;; *) false ;; esac; then
    warngate "lint (golangci-lint, $label)" "$out"
  else
    fail "lint (golangci-lint, $label)" "$out"
  fi
else
  skip "lint (golangci-lint not installed)"
fi

# 5 style greps
ADDEDARG=()
[ "$ADDED_ONLY" -eq 1 ] && ADDEDARG=(--added "$BASE")
if [ "$ALLPKGS" -eq 1 ]; then
  out="$(bash "$SELF_DIR/style-greps.sh" --root . --waive "$WAIVE" ${ADDEDARG[@]+"${ADDEDARG[@]}"} $(find . -name '*.go' -not -path './vendor/*' | sed 's|^\./||') 2>&1)"
else
  out="$(bash "$SELF_DIR/style-greps.sh" --root . --waive "$WAIVE" ${ADDEDARG[@]+"${ADDEDARG[@]}"} "${GOFILES[@]}" 2>&1)"
fi
rc=$?
hits="$(printf '%s\n' "$out" | grep -E '^(HARD|WARN)' || true)"
if [ "$rc" -eq 0 ]; then
  pass "style greps ($(printf '%s\n' "$out" | tail -1))"; record "style greps" "$out"
  [ -n "$hits" ] && printf '%s\n' "$hits" | sed 's/^/           /'
else
  FAILED=$((FAILED+1)); printf 'FAIL     %s\n' "style greps"; record "style greps" "$out"
  printf '%s\n' "$hits" | sed 's/^/           /'
fi

# 6 tests
if [ "$NOTEST" -eq 1 ]; then
  skip "tests (--no-test)"
else
  args=(-count=1 -timeout=120s)
  [ "$RACE" -eq 1 ] && args+=(-race)
  [ "$INTEG" -eq 1 ] && args+=(-tags integration)
  if out="$(go test "${args[@]}" "${PKGS[@]}" 2>&1)"; then pass "tests"; else fail "tests" "$out"; fi
fi

echo "== go-gates: ${FAILED} failed gate(s), full output in $LOG =="
[ "$FAILED" -eq 0 ]
