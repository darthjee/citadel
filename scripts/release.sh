#!/usr/bin/env bash
#
# release.sh — release the application.
#
# Run scripts/release.sh --help for the usage.
#
# The per-concern logic lives in scripts/release/*.sh. It prepares and pushes
# the release branch.
#
# The script checks out another commit while running, so everything it needs is
# sourced first and its body is in main, parsed in full before the first
# checkout.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# ROOT is read by the sourced scripts.
# shellcheck disable=SC2034
ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

# shellcheck source-path=SCRIPTDIR source=release/args.sh
source "$SCRIPT_DIR/release/args.sh"
# shellcheck source-path=SCRIPTDIR source=release/preflight.sh
source "$SCRIPT_DIR/release/preflight.sh"
# shellcheck source-path=SCRIPTDIR source=release/branch.sh
source "$SCRIPT_DIR/release/branch.sh"

main() {
  parse_args "$@"
  preflight
  prepare_release_branch
}

# On one line so bash never reads past it from the file, which a checkout may
# have replaced.
# shellcheck disable=SC2317
{ main "$@"; exit; }
