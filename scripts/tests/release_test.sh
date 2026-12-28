#!/usr/bin/env bash
#
# Tests of scripts/release.sh and scripts/bump_version.sh. Run with:
#
#   docker-compose run --rm scripts_tests
#
# Every test works on a temporary repository whose "origin" is a local bare
# repository, with gh replaced by a stub: nothing reaches GitHub.

set -uo pipefail

SCRIPTS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TAB=$'\t'
PR_LINK="https://github.com/example/app/pull/1"

# ── Fixtures ──────────────────────────────────────────────────────────────────

write_gh_stub() {
  cat > "$BIN/gh" <<'STUB'
#!/usr/bin/env bash
set -euo pipefail

echo "$*" >> "$GH_STATE/calls"

if [[ "$1" == "api" ]]; then
  [[ ! -f "$GH_STATE/api_failure" ]] || exit 1
  case "$*" in
    *check-runs*) cat "$GH_STATE/check_runs" ;;
    *) cat "$GH_STATE/statuses" ;;
  esac
  exit 0
fi

case "$1 $2" in
  "pr create")
    while [[ $# -gt 0 ]]; do
      if [[ "$1" == "--head" ]]; then
        echo "$2" > "$GH_STATE/branch"
      fi
      shift
    done
    echo "https://github.com/example/app/pull/1"
    ;;
  "pr view")
    if [[ "$*" == *mergeCommit* ]]; then
      cat "$GH_STATE/merge_commit"
      exit 0
    fi
    if [[ -f "$GH_STATE/view_failures" ]]; then
      left="$(cat "$GH_STATE/view_failures")"
      if [[ "$left" == "always" ]]; then
        exit 1
      fi
      if [[ "$left" -gt 0 ]]; then
        echo $((left - 1)) > "$GH_STATE/view_failures"
        exit 1
      fi
    fi
    head="$(git -C "$GH_ORIGIN" rev-parse "$(cat "$GH_STATE/branch")")"
    sed "s/@HEAD@/$head/" "$GH_STATE/pr_view"
    ;;
  "pr merge")
    tree="$(git -C "$GH_ORIGIN" rev-parse "$(cat "$GH_STATE/branch")^{tree}")"
    sha="$(git -C "$GH_ORIGIN" commit-tree "$tree" -p main -m "squash")"
    git -C "$GH_ORIGIN" update-ref refs/heads/main "$sha"
    echo "$sha" > "$GH_STATE/merge_commit"
    if [[ -f "$GH_STATE/after_merge" ]]; then
      bash "$GH_STATE/after_merge"
    fi
    ;;
  *) exit 1 ;;
esac
STUB
  chmod +x "$BIN/gh"
}

write_project() {
  mkdir -p "$WORK/backend" "$WORK/frontend" "$WORK/scripts"

  cat > "$WORK/README.md" <<'README'
# App

**Current Version:** [0.3.4](https://github.com/example/app/releases/tag/0.3.4)

**Next Release:** [0.3.5](https://github.com/example/app/compare/0.3.4...main)
README
  printf '{\n  "name": "backend",\n  "version": "0.3.4"\n}\n' > "$WORK/backend/package.json"
  printf '{\n  "name": "frontend",\n  "version": "0.3.4"\n}\n' > "$WORK/frontend/package.json"

  cp "$SCRIPTS_DIR/release.sh" "$SCRIPTS_DIR/bump_version.sh" "$WORK/scripts/"
  cp -R "$SCRIPTS_DIR/release" "$WORK/scripts/release"
  chmod +x "$WORK/scripts/release.sh" "$WORK/scripts/bump_version.sh"
}

# Sets the answer of the PR query: <state> <mergeable> <mergeStateStatus>,
# then one check line per remaining argument.
pr_view() {
  local state="$1" mergeable="$2" merge_state="$3"
  shift 3

  {
    printf '%s\t%s\t%s\t@HEAD@\n' "$state" "$mergeable" "$merge_state"
    [[ $# -eq 0 ]] || printf '%s\n' "$@"
  } > "$GH_STATE/pr_view"
}

check_run() {
  printf '%s\trun\t%s\t%s' "$1" "$2" "$3"
}

commit_status() {
  printf '%s\tstatus\t%s\t' "$1" "$2"
}

setup() {
  TMP="$(mktemp -d)"
  trap 'rm -rf "$TMP"' EXIT

  BIN="$TMP/bin"
  WORK="$TMP/work"
  ORIGIN="$TMP/origin.git"
  export GH_STATE="$TMP/gh" GH_ORIGIN="$ORIGIN"
  export HOME="$TMP/home" GIT_CONFIG_NOSYSTEM=1
  export RELEASE_POLL_INTERVAL=0 RELEASE_POLL_TIMEOUT=2
  unset INPUT

  mkdir -p "$BIN" "$WORK" "$GH_STATE" "$HOME"
  git config --global user.name "Test"
  git config --global user.email "test@example.com"

  write_gh_stub
  write_project

  git init --quiet --bare "$ORIGIN"
  git -C "$ORIGIN" symbolic-ref HEAD refs/heads/main
  git init --quiet "$WORK"
  git -C "$WORK" symbolic-ref HEAD refs/heads/main
  git -C "$WORK" add -A
  git -C "$WORK" commit --quiet -m "initial"
  git -C "$WORK" remote add origin "$ORIGIN"
  git -C "$WORK" push --quiet -u origin main
  git -C "$WORK" tag 0.3.4
  git -C "$WORK" push --quiet origin refs/tags/0.3.4

  pr_view OPEN MERGEABLE CLEAN "$(check_run test COMPLETED SUCCESS)"
  printf '%s\n' "$(check_run test COMPLETED SUCCESS)" > "$GH_STATE/check_runs"
  printf '%s\n' "$(commit_status ci/build SUCCESS)" > "$GH_STATE/statuses"
}

# ── Helpers ───────────────────────────────────────────────────────────────────

# Runs release.sh with INPUT as stdin (no input when unset). Sets STATUS and
# OUTPUT.
run_release() {
  if [[ -n "${INPUT+set}" ]]; then
    printf '%b' "$INPUT" > "$TMP/input"
  else
    : > "$TMP/input"
  fi

  set +e
  OUTPUT="$(cd "$WORK" && PATH="$BIN:$PATH" ./scripts/release.sh "$@" 2>&1 < "$TMP/input")"
  STATUS=$?
  set -e
}

die() {
  printf '  %s\n' "$1"
  printf '  exit status: %s\n  output:\n%s\n' "${STATUS:-none}" "${OUTPUT:-}"
  exit 1
}

assert_status() {
  [[ "$STATUS" == "$1" ]] || die "expected exit status $1"
}

assert_output() {
  [[ "$OUTPUT" == *"$1"* ]] || die "expected the output to contain: $1"
}

refute_output() {
  [[ "$OUTPUT" != *"$1"* ]] || die "expected the output not to contain: $1"
}

assert_equals() {
  [[ "$1" == "$2" ]] || die "expected '$1', got '$2'"
}

gh_calls() {
  cat "$GH_STATE/calls" 2>/dev/null || true
}

assert_called() {
  [[ "$(gh_calls)" == *"$1"* ]] || die "expected gh to be called with: $1"
}

refute_called() {
  [[ "$(gh_calls)" != *"$1"* ]] || die "expected gh not to be called with: $1"
}

origin_ref() {
  git -C "$ORIGIN" rev-parse --quiet --verify "$1" || true
}

# Nothing was created locally or on origin, and HEAD is still on main.
assert_untouched() {
  assert_equals "main" "$(git -C "$WORK" symbolic-ref --short HEAD)"
  assert_equals "" "$(git -C "$WORK" branch --list 'release/*')"
  assert_equals "" "$(gh_calls)"
}

assert_not_tagged() {
  assert_equals "" "$(origin_ref refs/tags/0.3.5)"
}

# Commits a README change on main and pushes it.
edit_readme() {
  sed "$1" "$WORK/README.md" > "$TMP/readme"
  cat "$TMP/readme" > "$WORK/README.md"
  git -C "$WORK" commit --quiet -am "readme"
  git -C "$WORK" push --quiet origin main
}

# Runs classify_checks over the given lines and prints its result.
classify() {
  (
    source "$SCRIPTS_DIR/release/checks.sh"
    classify_checks "$(printf '%s\n' "$@")"
    echo "$CHECKS_RESULT"
  )
}

# ── Usage and arguments ───────────────────────────────────────────────────────

test_no_arguments_prints_the_usage() {
  run_release
  assert_status 0
  assert_output "Usage:"
  assert_output "the tag"
  assert_untouched
}

test_help_wins_over_other_arguments() {
  run_release --bogus --help
  assert_status 0
  assert_output "Usage:"
  assert_untouched
}

test_bad_arguments_exit_2() {
  local arguments
  for arguments in "--bogus" "--yes" "--project 1.2" "--project v1.2.3" "--project --project"; do
    # Word splitting of the arguments is intended.
    run_release $arguments
    assert_status 2
  done
  assert_untouched
}

# ── Stop conditions ───────────────────────────────────────────────────────────

test_untracked_file_stops() {
  touch "$WORK/untracked"
  run_release --project
  assert_status 1
  assert_output "not clean"
  assert_untouched
}

test_version_not_greater_stops() {
  local version
  for version in 0.3.4 0.3.3 0.2.9; do
    run_release --project "$version"
    assert_status 1
    assert_output "not greater"
  done
  assert_untouched
}

test_versions_are_compared_as_numbers() {
  run_release --project 0.3.10 --dry-run
  assert_status 0
}

test_invalid_next_release_stops() {
  edit_readme 's/\[0\.3\.5\]/[next]/'
  run_release --project
  assert_status 1
  assert_output "Invalid version"
  assert_untouched
}

test_tag_on_origin_stops() {
  git -C "$ORIGIN" tag 0.3.5 main
  run_release --project
  assert_status 1
  assert_output "already exists"
  assert_untouched
}

test_local_tag_stops() {
  git -C "$WORK" tag 0.3.5
  run_release --project
  assert_status 1
  assert_output "already exists"
  assert_untouched
}

test_local_release_branch_stops() {
  git -C "$WORK" branch release/project-0.3.5
  run_release --project
  assert_status 1
  assert_output "already exists"
  assert_equals "main" "$(git -C "$WORK" symbolic-ref --short HEAD)"
  assert_equals "" "$(gh_calls)"
}

test_release_branch_on_origin_stops() {
  git -C "$ORIGIN" branch release/project-0.3.5 main
  run_release --project
  assert_status 1
  assert_output "already exists on origin"
  assert_untouched
}

test_untagged_current_version_warns() {
  git -C "$ORIGIN" tag -d 0.3.4 >/dev/null
  git -C "$WORK" tag -d 0.3.4 >/dev/null
  run_release --project --dry-run
  assert_status 0
  assert_output "Warning: the current version 0.3.4 has no tag on origin"
}

test_dry_run_stops_after_the_commit() {
  run_release --project --dry-run
  assert_status 0
  assert_equals "Release project 0.3.5" \
    "$(git -C "$WORK" log -1 --format=%s release/project-0.3.5)"
  assert_equals "$(origin_ref main)" "$(git -C "$WORK" rev-parse 'release/project-0.3.5^')"
  assert_equals "" "$(origin_ref refs/heads/release/project-0.3.5)"
  assert_equals "" "$(gh_calls)"
}

# ── Check classification ──────────────────────────────────────────────────────

test_no_checks_is_pending() {
  assert_equals "pending" "$(classify "")"
}

test_green_needs_the_test_check_run() {
  assert_equals "green" "$(classify "$(check_run test COMPLETED SUCCESS)")"
  assert_equals "pending" "$(classify "$(check_run build COMPLETED SUCCESS)")"
  assert_equals "pending" "$(classify "$(commit_status test SUCCESS)")"
  assert_equals "pending" "$(classify "$(check_run test COMPLETED SKIPPED)")"
  assert_equals "pending" "$(classify "$(check_run test IN_PROGRESS "")")"
}

test_other_checks_must_pass() {
  local ok
  ok="$(check_run test COMPLETED SUCCESS)"

  assert_equals "green" "$(classify "$ok" "$(check_run a COMPLETED NEUTRAL)" \
    "$(check_run b COMPLETED SKIPPED)" "$(commit_status c SUCCESS)")"
  assert_equals "red" "$(classify "$ok" "$(check_run GitGuardian COMPLETED FAILURE)")"
  assert_equals "red" "$(classify "$ok" "$(check_run a COMPLETED CANCELLED)")"
  assert_equals "red" "$(classify "$ok" "$(commit_status c ERROR)")"
  assert_equals "pending" "$(classify "$ok" "$(check_run a QUEUED "")")"
  assert_equals "pending" "$(classify "$ok" "$(commit_status c PENDING)")"
}

test_codacy_checks_are_ignored() {
  assert_equals "green" "$(classify "$(check_run test COMPLETED SUCCESS)" \
    "$(check_run "Codacy Static Code Analysis" COMPLETED FAILURE)" \
    "$(commit_status "Codacy Coverage" PENDING)")"
}

# ── Pull request ──────────────────────────────────────────────────────────────

test_red_pr_exits_3() {
  pr_view OPEN MERGEABLE UNSTABLE "$(check_run test COMPLETED FAILURE)"
  run_release --project --yes
  assert_status 3
  assert_output "$PR_LINK"
  refute_called "pr merge"
}

test_conflicting_pr_exits_4() {
  pr_view OPEN CONFLICTING DIRTY
  run_release --project --yes
  assert_status 4
  refute_called "pr merge"
}

test_closed_pr_exits_5() {
  pr_view CLOSED MERGEABLE CLEAN
  run_release --project --yes
  assert_status 5
  refute_called "pr merge"
}

test_blocked_pr_exits_5() {
  pr_view OPEN MERGEABLE BLOCKED "$(check_run test COMPLETED SUCCESS)"
  run_release --project --yes
  assert_status 5
  refute_called "pr merge"
}

test_failed_query_is_never_green() {
  echo always > "$GH_STATE/view_failures"
  run_release --project --yes
  assert_status 5
  assert_output "Timed out"
  refute_called "pr merge"
}

test_failed_query_is_retried() {
  echo 2 > "$GH_STATE/view_failures"
  run_release --project --yes
  assert_status 0
}

test_failed_main_query_never_tags() {
  touch "$GH_STATE/api_failure"
  run_release --project --yes
  assert_status 5
  assert_not_tagged
}

test_red_main_exits_3_without_tag() {
  printf '%s\n' "$(commit_status ci/build FAILURE)" > "$GH_STATE/statuses"
  run_release --project --yes
  assert_status 3
  assert_not_tagged
}

# ── Confirmations ─────────────────────────────────────────────────────────────

test_no_input_does_not_merge() {
  run_release --project
  assert_status 1
  assert_output "not merged"
  refute_called "pr merge"
  assert_not_tagged
}

test_refused_merge() {
  INPUT='n\n'
  run_release --project
  assert_status 1
  assert_output "Not confirmed: not merged"
  refute_called "pr merge"
  assert_not_tagged
}

test_refused_tag() {
  INPUT='y\nn\n'
  run_release --project
  assert_status 1
  assert_output "0.3.5 not pushed"
  assert_called "pr merge"
  assert_not_tagged
}

test_no_input_for_the_tag_does_not_push_it() {
  INPUT='y\n'
  run_release --project
  assert_status 1
  assert_output "No input to read a confirmation from: 0.3.5 not pushed"
  assert_not_tagged
}

# ── Tagging ───────────────────────────────────────────────────────────────────

test_tag_already_on_the_merge_commit_is_skipped() {
  echo 'git -C "$GH_ORIGIN" tag -a -m release 0.3.5 main' > "$GH_STATE/after_merge"
  run_release --project --yes
  assert_status 0
  assert_output "already on origin"
  refute_output "Pushed the tag"
}

test_tag_on_another_commit_stops() {
  local previous
  previous="$(origin_ref main)"
  echo 'git -C "$GH_ORIGIN" tag 0.3.5 main~1' > "$GH_STATE/after_merge"
  run_release --project --yes
  assert_status 1
  assert_output "not on the merge commit"
  assert_equals "$previous" "$(origin_ref refs/tags/0.3.5)"
}

# ── Full run ──────────────────────────────────────────────────────────────────

test_full_run_tags_the_merge_commit() {
  local head
  INPUT='y\ny\n'
  run_release --project
  assert_status 0
  head="$(origin_ref refs/heads/release/project-0.3.5)"
  assert_called "pr create --base main --head release/project-0.3.5"
  assert_called "pr merge $PR_LINK --squash --match-head-commit $head"
  assert_called "commits/$(origin_ref main)/check-runs"
  assert_called "commits/$(origin_ref main)/status"
  assert_equals "$(origin_ref main)" "$(origin_ref refs/tags/0.3.5)"
}

test_pr_merged_by_someone_else_is_tagged() {
  pr_view MERGED UNKNOWN UNKNOWN
  git -C "$ORIGIN" rev-parse main > "$GH_STATE/merge_commit"
  run_release --project --yes
  assert_status 0
  refute_called "pr merge"
  assert_equals "$(origin_ref main)" "$(origin_ref refs/tags/0.3.5)"
}

# ── Version bump ──────────────────────────────────────────────────────────────

bump() {
  set +e
  OUTPUT="$(cd "$WORK" && ./scripts/bump_version.sh "$@" 2>&1)"
  STATUS=$?
  set -e
}

test_bump_writes_every_version() {
  bump
  assert_status 0
  OUTPUT="$(cat "$WORK/README.md" "$WORK/backend/package.json" "$WORK/frontend/package.json")"
  assert_output "**Current Version:** [0.3.5](https://github.com/example/app/releases/tag/0.3.5)"
  assert_output "**Next Release:** [0.3.6](https://github.com/example/app/compare/0.3.5...main)"
  refute_output '"version": "0.3.4"'
}

test_bump_twice_changes_nothing_the_second_time() {
  local first
  bump 0.3.5
  first="$(git -C "$WORK" diff)"
  bump 0.3.5
  assert_status 0
  assert_equals "$first" "$(git -C "$WORK" diff)"
}

test_bump_checks_everything_before_writing() {
  printf '{}\n' > "$WORK/backend/package.json"
  git -C "$WORK" commit --quiet -am "broken"
  bump 0.3.5
  assert_status 1
  assert_equals "" "$(git -C "$WORK" status --porcelain)"

  bump 1.2
  assert_status 1
  assert_equals "" "$(git -C "$WORK" status --porcelain)"
}

# ── Runner ────────────────────────────────────────────────────────────────────

passed=0
failed=0

for name in $(declare -F | awk '$3 ~ /^test_/ { print $3 }'); do
  # Not in a condition, so "set -e" stays effective inside the subshell.
  (
    set -e
    setup
    "$name"
  )
  status=$?

  if [[ $status -eq 0 ]]; then
    passed=$((passed + 1))
    echo "ok   $name"
  else
    failed=$((failed + 1))
    echo "FAIL $name"
  fi
done

echo "$passed passed, $failed failed"
[[ $failed -eq 0 ]]
