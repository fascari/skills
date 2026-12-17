#!/usr/bin/env bash
# Deterministic quality gates for a Go change. Costs no model tokens.
#
# Usage: check.sh [--root DIR] [--base REF] [--all] [--race] [--integration] [--no-test]
#                 [--repo-lint CMD]... [--ci-only NAME]... [--ci-source FILE]... [--config-date DATE]
#                 [--waive LIST]
#   --root DIR       project root (default: current directory)
#   --base REF       compare against REF (merge base) instead of HEAD
#   --all            check every package (./...) instead of the changed ones
#   --race           run tests with the race detector
#   --integration    also run tests tagged "integration"
#   --no-test        skip the test gate
#   --repo-lint CMD  a check the project's CI runs and that can run here, run from --root;
#                    it must pass. Repeat it for each such check (lint, nitpicker, tests).
#   --ci-only NAME   a check the project's CI runs and that cannot run here. It is printed
#                    as NOT RUN and counted in the summary, never as a pass. Repeatable.
#   --ci-source FILE a CI file the checks were read from. With --config-date, warns when
#                    FILE changed after that date, since the recorded checks may be stale.
#   --config-date D  the date (YYYY-MM-DD) the project's checks were recorded.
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
# golangci-lint uses the project's config, else the user's
# ~/.config/agent-skills/golangci.yml (or $AGENT_SKILLS_CONFIG_DIR/golangci.yml), else the
# kit's golangci.example.yml, never golangci's bare defaults. The output names which. Without --all it reports only
# findings on lines the change adds or edits (--new-from-merge-base).
# Output: one PASS, FAIL or SKIPPED line per gate, then a summary.
# Exit:   0 when no gate FAILED, 1 when one did, 2 on a usage error such as an
#         unknown --base ref.
#
# Compatible with bash 3.2 (macOS default).

set -u

ROOT="."; BASE=""; ALLPKGS=0; RACE=0; INTEG=0; NOTEST=0; WAIVE=""; ADDED_ONLY=0
REPO_LINTS=(); CI_ONLY=(); CI_SOURCES=(); CONFIG_DATE=""
while [ $# -gt 0 ]; do
  case "$1" in
    --root) ROOT="$2"; shift 2 ;;
    --base) BASE="$2"; shift 2 ;;
    --all) ALLPKGS=1; shift ;;
    --race) RACE=1; shift ;;
    --integration) INTEG=1; shift ;;
    --no-test) NOTEST=1; shift ;;
    --repo-lint) REPO_LINTS+=("$2"); shift 2 ;;
    --ci-only) CI_ONLY+=("$2"); shift 2 ;;
    --ci-source) CI_SOURCES+=("$2"); shift 2 ;;
    --config-date) CONFIG_DATE="$2"; shift 2 ;;
    --waive) WAIVE="$2"; shift 2 ;;
    --added-only) ADDED_ONLY=1; shift ;;
    -h|--help) awk 'NR > 1 && /^#/ { print; next } NR > 1 { exit }' "$0"; exit 0 ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
done

SELF_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# -P resolves symlinks: golangci-lint --new-from-merge-base matches git paths against
# the physical path and reports nothing from a symlinked directory.
cd -P "$ROOT" 2>/dev/null || { echo "cannot cd into $ROOT" >&2; exit 2; }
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

# 3 the checks the project's CI runs: each one that can run here must pass, and each one
# that cannot is reported as not run, never as a pass.
NOTRUN=0
if [ ${#REPO_LINTS[@]} -gt 0 ]; then
  for cmd in "${REPO_LINTS[@]}"; do
    if out="$(bash -c "$cmd" 2>&1)"; then pass "project check: $cmd"; else fail "project check: $cmd" "$out"; fi
  done
else
  skip "project checks: none recorded, so what the CI runs is unknown, run the setup-go-skills skill"
fi
for name in ${CI_ONLY[@]+"${CI_ONLY[@]}"}; do
  NOTRUN=$((NOTRUN+1)); printf 'NOT RUN  CI check: %s (runs only in CI)\n' "$name"
done
if [ -n "$CONFIG_DATE" ]; then
  for src in ${CI_SOURCES[@]+"${CI_SOURCES[@]}"}; do
    changed="$(git log -1 --format=%cs -- "$src" 2>/dev/null)"
    if [ -n "$changed" ] && [[ "$changed" > "$CONFIG_DATE" ]]; then
      printf 'WARN     CI file %s changed on %s, after the checks were recorded on %s: rerun the setup-go-skills skill\n' "$src" "$changed" "$CONFIG_DATE"
    fi
  done
fi

# 4 golangci-lint with the project's config, or the kit config when there is none
if command -v golangci-lint >/dev/null 2>&1; then
  cfg=(); label="project config"
  if ! golangci-lint config path >/dev/null 2>&1; then
    user_cfg="${AGENT_SKILLS_CONFIG_DIR:-$HOME/.config/agent-skills}/golangci.yml"
    if [ -f "$user_cfg" ]; then
      cfg=(-c "$user_cfg"); label="user config"
    else
      cfg=(-c "$SELF_DIR/../golangci.example.yml"); label="kit config"
    fi
  fi
  disable=()
  IFS=',' read -r -a waived <<<"$WAIVE"
  for w in ${waived[@]+"${waived[@]}"}; do
    case "$w" in S[0-9]*|golangci-lint|"") ;; *) disable+=(-D "$w") ;; esac
  done
  # Report only findings on code this change adds or edits, so old code in a changed
  # package does not fail the gate. --all checks the whole module.
  scope=()
  [ "$ALLPKGS" -eq 0 ] && scope=(--new-from-merge-base "${BASE:-HEAD}")
  if out="$(golangci-lint run ${cfg[@]+"${cfg[@]}"} ${disable[@]+"${disable[@]}"} ${scope[@]+"${scope[@]}"} "${PKGS[@]}" 2>&1)"; then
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

echo "== go-gates: ${FAILED} failed gate(s), ${NOTRUN} CI-only check(s) not run, full output in $LOG =="
[ "$FAILED" -eq 0 ]
