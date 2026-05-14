#!/bin/bash

# ralphonce.sh — Codeboard's single-iteration Ralph (human-in-the-loop).
#
# Run once, review the output + diff + PR, re-run when ready. Use ralph.sh
# for the fully-autonomous solo loop. Use the codeboard kanban's "Spawn N
# agents" button for the multi-agent swarm (post-issue-#11).
#
# Adapted from snarktank/ralph. Technique: Geoffrey Huntley.
#
# Source of truth: scripts/RALPH_PROMPT.md (+ scripts/ralph.config).
# Never read in-loop: scripts/archive/**.
#
# Usage:
#   ./scripts/ralphonce.sh
#
# Effect after claude exits (added per Kane's direct request 2026-05-11):
#   - If the agent committed, push the current branch (typically ralph/work)
#     to origin. Solo mode is "staging" — every iteration's commit stacks on
#     the same branch and updates ONE long-lived PR (today: PR #22). This is
#     the same stacked-branch pattern that #18 retired for swarm mode in
#     favour of per-issue branches; it is intentional here because solo runs
#     are review-friendly and Kane never wants to wake to 50 separate PRs.
#   - Open a PR with the `automerge` label IF none exists for this branch,
#     swallow "already exists" errors otherwise.
#   - Request `gh pr merge --auto --squash` so the PR auto-merges once
#     verify is green (hard rule #7). Failure is recoverable — see worker.sh
#     #19 entry; this script emits the same WAITING: block and exits 0.

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

CONFIG_FILE="$SCRIPT_DIR/ralph.config"
PROMPT_FILE="$SCRIPT_DIR/RALPH_PROMPT.md"
PROGRESS_FILE="$SCRIPT_DIR/progress.txt"

PROJECT_NAME="codeboard"
if [ -f "$CONFIG_FILE" ]; then
  # shellcheck disable=SC1090
  source "$CONFIG_FILE"
fi

if [ ! -f "$PROMPT_FILE" ]; then
  echo "Error: $PROMPT_FILE not found." >&2
  exit 1
fi

if [ ! -f "$PROGRESS_FILE" ]; then
  {
    echo "# Codeboard — Ralph Progress Log"
    echo "Started: $(date -u +%Y-%m-%dT%H:%M:%SZ)"
    echo "---"
  } > "$PROGRESS_FILE"
fi

echo "Codeboard — Ralph Wiggum (single iteration)"
echo "Prompt:   $PROMPT_FILE"
echo "Progress: $PROGRESS_FILE"
echo "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
echo ""

PROMPT_CONTENT="$(cat "$PROMPT_FILE")"
CLAUDE_BIN="$(command -v claude || echo /usr/local/bin/claude)"

cd "$PROJECT_DIR"

# Capture HEAD before claude so we can detect a shipped commit. No commit →
# no push (silent no-op for "no work" iterations, matching worker.sh #18).
BEFORE_HEAD="$(git rev-parse HEAD 2>/dev/null || echo '')"

set +e
"$CLAUDE_BIN" --dangerously-skip-permissions "$PROMPT_CONTENT"
CLAUDE_RC=$?
set -e

# Hard rule #7: PR + auto-merge for shipped work. Stacked-branch flavour for
# solo mode — push the current branch (PR auto-updates if one is open),
# open a new PR only if none exists, then re-queue auto-merge.
AFTER_HEAD="$(git rev-parse HEAD 2>/dev/null || echo '')"
if [ -n "$BEFORE_HEAD" ] && [ "$BEFORE_HEAD" != "$AFTER_HEAD" ]; then
  git push -u origin HEAD
  # `gh pr create` exits non-zero with "a pull request for branch X already
  # exists" — swallow only that family of errors so a real failure (auth,
  # network) still surfaces in the operator's terminal.
  CREATE_OUT="$(gh pr create --fill --label automerge --base main 2>&1)" \
    || echo "$CREATE_OUT" | grep -qE 'already exists|No commits between' \
    || { echo "$CREATE_OUT" >&2; exit 1; }
  if ! gh pr merge --auto --squash; then
    cat >&2 <<'EOF'
WAITING: PR auto-merge rejected by GitHub

Reason: `gh pr merge --auto --squash` exited non-zero. Most commonly this
means the repo doesn't have "Allow auto-merge" enabled, or branch protection
on `main` is missing the required-status-checks rule.

Action required:
  1. Open the repo on github.com → Settings → General → enable "Allow auto-merge"
  2. Settings → Branches → branch protection on `main`:
     - Require status checks to pass before merging
     - (Optional) Require branches to be up to date before merging
  3. If a CI workflow exists, add it as a required status check

To resume: re-running ralphonce.sh is safe; the PR is already open and will
auto-merge on the next push or via `gh pr merge --auto --squash <PR-URL>`
once the settings above are in place.
EOF
  fi
fi

exit "$CLAUDE_RC"
