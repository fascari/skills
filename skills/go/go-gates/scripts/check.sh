#!/usr/bin/env bash
# Deterministic quality gates for a Go change. Costs no model tokens.
#
# Usage: check.sh [--root DIR] [--base REF] [--all] [--race] [--integration] [--no-test]
#   --root DIR       project root (default: current directory)
#   --base REF       compare against REF (merge base) instead of HEAD
#   --all            check every package (./...) instead of the changed ones
#   --race           run tests with the race detector
#   --integration    also run tests tagged "integration"
#   --no-test        skip the test gate
#
# Gates, in order: format, vet, lint, style greps, tests.
# Output: one PASS, FAIL or SKIPPED line per gate, then a summary.
# Exit:   0 when no gate FAILED, 1 otherwise.
#
# Compatible with bash 3.2 (macOS default).

set -u

ROOT="."; BASE=""; ALLPKGS=0; RACE=0; INTEG=0; NOTEST=0
while [ $# -gt 0 ]; do
  case "$1" in
    --root) ROOT="$2"; shift 2 ;;
    --base) BASE="$2"; shift 2 ;;
    --all) ALLPKGS=1; shift ;;
    --race) RACE=1; shift ;;
    --integration) INTEG=1; shift ;;
    --no-test) NOTEST=1; shift ;;
    -h|--help) sed -n '2,17p' "$0"; exit 0 ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
done

SELF_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT" 2>/dev/null || { echo "cannot cd into $ROOT" >&2; exit 2; }
[ -f go.mod ] || { echo "no go.mod in $(pwd); not a Go module root" >&2; exit 2; }

FAILED=0
pass() { printf 'PASS     %s\n' "$1"; }
fail() { FAILED=$((FAILED+1)); printf 'FAIL     %s\n' "$1"; [ -n "${2:-}" ] && printf '%s\n' "$2" | head -40 | sed 's/^/           /'; }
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

# 3 lint
if command -v golangci-lint >/dev/null 2>&1; then
  if out="$(golangci-lint run "${PKGS[@]}" 2>&1)"; then pass "lint (golangci-lint)"; else fail "lint (golangci-lint)" "$out"; fi
else
  skip "lint (golangci-lint not installed)"
fi

# 4 style greps
if [ "$ALLPKGS" -eq 1 ]; then
  out="$(bash "$SELF_DIR/style-greps.sh" --root . $(find . -name '*.go' -not -path './vendor/*' | sed 's|^\./||') 2>&1)"
else
  out="$(bash "$SELF_DIR/style-greps.sh" --root . "${GOFILES[@]}" 2>&1)"
fi
rc=$?
hits="$(printf '%s\n' "$out" | grep -E '^(HARD|WARN)' || true)"
if [ "$rc" -eq 0 ]; then
  pass "style greps ($(printf '%s\n' "$out" | tail -1))"
  [ -n "$hits" ] && printf '%s\n' "$hits" | head -30 | sed 's/^/           /'
else
  fail "style greps" "$hits"
fi

# 5 tests
if [ "$NOTEST" -eq 1 ]; then
  skip "tests (--no-test)"
else
  args=(-count=1 -timeout=120s)
  [ "$RACE" -eq 1 ] && args+=(-race)
  [ "$INTEG" -eq 1 ] && args+=(-tags integration)
  if out="$(go test "${args[@]}" "${PKGS[@]}" 2>&1)"; then pass "tests"; else fail "tests" "$out"; fi
fi

echo "== go-gates: ${FAILED} failed gate(s) =="
[ "$FAILED" -eq 0 ]
