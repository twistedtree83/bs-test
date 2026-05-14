#!/usr/bin/env bash

# ralph-swarm-worker.sh — single-iteration agent worker for codeboard's swarm.
#
# argv: slot id (1, 2, or 3)
# env:  CODEBOARD_DATA_DIR — absolute path to codeboard's data dir;
#         defaults to "$SCRIPT_DIR/../data" (correct in the dogfood case where
#         the watched project IS codeboard).
#
# Effect:
#   1. Runs `claude -p "$(cat RALPH_PROMPT.md)" --output-format stream-json
#      --verbose --dangerously-skip-permissions` once, teeing stdout to
#      "$CODEBOARD_DATA_DIR/projects/$PROJECT_NAME/logs/agent-$SLOT.jsonl".
#   2. If the agent committed during the iteration, pushes the worktree's
#      branch to origin, opens a PR with the `automerge` label, and requests
#      `gh pr merge --auto --squash` (hard rule #7).
#
# Single iteration only — multi-iteration loop is issue #11.

set -euo pipefail

if [ "$#" -lt 1 ]; then
  echo "ralph-swarm-worker.sh: missing slot id (expected 1, 2, or 3)" >&2
  exit 64
fi

SLOT="$1"
case "$SLOT" in
  1|2|3) ;;
  *)
    echo "ralph-swarm-worker.sh: invalid slot '$SLOT' (expected 1, 2, or 3)" >&2
    exit 64
    ;;
esac

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG_FILE="$SCRIPT_DIR/ralph.config"
PROMPT_FILE="$SCRIPT_DIR/RALPH_PROMPT.md"

if [ ! -f "$CONFIG_FILE" ]; then
  echo "ralph-swarm-worker.sh: ralph.config not found at $CONFIG_FILE" >&2
  exit 65
fi
# shellcheck disable=SC1090
. "$CONFIG_FILE"

if [ -z "${PROJECT_NAME:-}" ]; then
  echo "ralph-swarm-worker.sh: PROJECT_NAME missing from ralph.config" >&2
  exit 65
fi

# Source shared reaper helpers. Swarm workers use the orphan-only API
# (reap_orphan_claudes) — pattern (3) "stale claude by age" is unsafe across
# concurrent slots (sibling slot's legit long-running claude is "not in our
# chain" and would be killed).
REAPER_LIB="$SCRIPT_DIR/lib/reaper.sh"
if [ ! -f "$REAPER_LIB" ]; then
  echo "ralph-swarm-worker.sh: reaper lib not found at $REAPER_LIB" >&2
  exit 65
fi
# shellcheck disable=SC1090
. "$REAPER_LIB"

if [ ! -f "$PROMPT_FILE" ]; then
  echo "ralph-swarm-worker.sh: RALPH_PROMPT.md not found at $PROMPT_FILE" >&2
  exit 65
fi

DATA_DIR="${CODEBOARD_DATA_DIR:-$SCRIPT_DIR/../data}"
LOG_DIR="$DATA_DIR/projects/$PROJECT_NAME/logs"
LOG_FILE="$LOG_DIR/agent-$SLOT.jsonl"
CLAIMS_DIR="$DATA_DIR/projects/$PROJECT_NAME/claims"
mkdir -p "$LOG_DIR" "$CLAIMS_DIR"

# Per-iteration filesystem claim lock (issue #44, replaces the broken
# gh-add-assignee race-detection from #10). $CLAIMED_LOCK_PATH is set by the
# atomic-claim block below when a candidate is won; the trap on EXIT and the
# end-of-iteration cleanup remove it so the issue is re-claimable after the
# worker exits or crashes. See src/lib/claim.ts for the TS-side contract and
# architecture.md §22 (2026-05-12 — Issue #44) for the rationale.
CLAIMED_LOCK_PATH=""
cleanup_claim_lock() {
  if [ -n "${CLAIMED_LOCK_PATH:-}" ]; then
    rmdir "$CLAIMED_LOCK_PATH" 2>/dev/null || true
    CLAIMED_LOCK_PATH=""
  fi
}
trap cleanup_claim_lock EXIT

# Worktree-per-agent isolation (hard rule #5). $PWD is the watched-project root
# (the swarm coordinator cd's here before invoking us). Create the slot's
# worktree on first run; reuse on subsequent iterations. Cleanup is the
# coordinator's job via swarm.ts.stop → git worktree remove --force.
WORKTREE_DIR=".worktrees/agent-$SLOT"
if [ ! -d "$WORKTREE_DIR" ]; then
  git worktree add "$WORKTREE_DIR" -b "ralph/agent-$SLOT/main" main
fi
cd "$WORKTREE_DIR"

CLAUDE_BIN="$(command -v claude || echo /usr/local/bin/claude)"

# Multi-iteration loop (issue #11) — bounded by MAX_ITERATIONS env (default 50,
# matches solo Ralph in ralph.sh). Per architecture §7 the worker loops in-tmux
# so a single spawn ships many issues AFK without operator intervention. Each
# iteration is a fresh atomic claim → claude → push/PR cycle.
MAX_ITERATIONS="${MAX_ITERATIONS:-50}"
for ITERATION in $(seq 1 "$MAX_ITERATIONS"); do
  # Per-iteration reaper sweep — ORPHAN-ONLY (P1+P2). Catches mid-run orphans
  # without risking sibling slots. See scripts/lib/reaper.sh for the safety
  # contract.
  reap_orphan_claudes
  reap_stale_test_workers

  # Emit a synthetic iteration marker into the slot's JSONL before invoking
  # claude. swarm.status reads the latest marker per slot to show "(N/M)" in
  # the TopAppBar indicator (issue #11 acceptance #3).
  printf '{"type":"worker_iteration","n":%s,"max":%s,"slot":%s}\n' \
    "$ITERATION" "$MAX_ITERATIONS" "$SLOT" >> "$LOG_FILE"

  # Per architecture §14.5: reset the home branch to fresh upstream main
  # between iterations so per-issue branches start clean from origin/main.
  # Skipped on iteration 1 (worktree is freshly created from main). All
  # commands are silenced + tolerant of missing remote so tests without an
  # `origin` (the bulk of the JSONL-log suite) still pass.
  if [ "$ITERATION" -gt 1 ]; then
    git checkout "ralph/agent-$SLOT/main" >/dev/null 2>&1 || true
    git fetch origin main >/dev/null 2>&1 || true
    git reset --hard origin/main >/dev/null 2>&1 || true
  fi

  # Clear any prior iteration's exported claim so a failed claim this round
  # means claude sees `CLAIMED_ISSUE_NUMBER` UNSET (not the stale value).
  unset CLAIMED_ISSUE_NUMBER
  cleanup_claim_lock

  # Atomic issue claim (issue #44, replaces broken #10 primitive).
  # Race-safety primitive: `mkdir "$CLAIMS_DIR/$N.lock"` — POSIX-atomic
  # (EEXIST on second racer, no race window). The `gh issue edit
  # --add-assignee @me` call below is now DECORATIVE (kanban + GH-UI
  # visibility, not load-bearing); the old behaviour of treating its
  # non-zero exit as race-loss is gone because GH returns 0 on duplicate
  # adds (the bug surfaced by 2026-05-12 audit row 19).
  #
  # `gh issue list` failures (gh missing, no auth, no remote) stay silenced
  # so a misconfigured environment doesn't crash the iteration.
  CLAIMED_ISSUE_NUMBER=""
  ISSUE_LIST="$(gh issue list \
    --search 'no:assignee label:ready-for-agent' \
    --json number --jq '.[].number' 2>/dev/null || true)"
  if [ -n "$ISSUE_LIST" ]; then
    while IFS= read -r CANDIDATE; do
      [ -z "$CANDIDATE" ] && continue
      LOCK_PATH="$CLAIMS_DIR/$CANDIDATE.lock"
      if mkdir "$LOCK_PATH" 2>/dev/null; then
        CLAIMED_ISSUE_NUMBER="$CANDIDATE"
        CLAIMED_LOCK_PATH="$LOCK_PATH"
        # Decorative GH-UI visibility — non-fatal if gh fails (the local
        # lock above is what prevents two slots claiming the same issue).
        gh issue edit "$CANDIDATE" --add-assignee '@me' >/dev/null 2>&1 || true
        break
      fi
    done <<< "$ISSUE_LIST"
  fi
  if [ -n "$CLAIMED_ISSUE_NUMBER" ]; then
    export CLAIMED_ISSUE_NUMBER
    # Issue #15: swap `ready-for-agent` → `agent-coding` and emit a synthetic
    # JSONL event the SSE pipeline forwards to the kanban. The kanban moves
    # the card immediately instead of waiting for the 30s poll. If the swap
    # itself fails (network blip, label not yet created on the repo), the
    # iteration still proceeds — the polling fallback re-reads truth from gh.
    if gh issue edit "$CLAIMED_ISSUE_NUMBER" \
        --add-label agent-coding \
        --remove-label ready-for-agent >/dev/null 2>&1; then
      printf '{"type":"label_change","issue":%s,"from":"ready-for-agent","to":"agent-coding"}\n' \
        "$CLAIMED_ISSUE_NUMBER" >> "$LOG_FILE"
    fi
    # Per architecture §14.3: cut a fresh per-issue branch from the home
    # branch. Force-delete any stale local branch with this name first (a
    # prior aborted iteration may have left it behind) so the checkout -b
    # always succeeds.
    BRANCH="ralph/agent-$SLOT/issue-$CLAIMED_ISSUE_NUMBER"
    git branch -D "$BRANCH" >/dev/null 2>&1 || true
    git checkout -b "$BRANCH" >/dev/null 2>&1 || true
  fi

  # Capture HEAD before claude so we can detect whether the agent shipped a
  # commit on this iteration. No commit → no PR (worker is silent for "no
  # work" iterations).
  BEFORE_HEAD="$(git rev-parse HEAD)"

  # `--verbose` is required by the claude CLI when `--print` is paired with
  # `--output-format stream-json`; without it claude exits immediately.
  "$CLAUDE_BIN" \
    -p "$(cat "$PROMPT_FILE")" \
    --output-format stream-json \
    --verbose \
    --dangerously-skip-permissions \
    | tee -a "$LOG_FILE"

  # Hard rule #7: PR + auto-merge for shipped work. If the agent committed,
  # push the branch, open a PR with the `automerge` label, and request
  # auto-merge-on-green-verify. The actual merge happens later when CI passes.
  #
  # If `gh pr merge --auto --squash` fails (repo doesn't allow auto-merge or
  # branch protection rejects it), the work has still shipped — the PR is open;
  # Kane just needs to toggle one or two repo settings. We emit a WAITING:
  # block describing the action and continue the loop.
  AFTER_HEAD="$(git rev-parse HEAD)"
  if [ "$BEFORE_HEAD" != "$AFTER_HEAD" ]; then
    git push -u origin HEAD
    gh pr create --fill --label automerge --base main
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

To resume: re-running the worker is safe; the PR is already open and will
auto-merge on the next push or via `gh pr merge --auto --squash <PR-URL>`
once the settings above are in place.
EOF
    fi
  fi

  # End the loop when the agent emits the COMPLETE promise. Grep the slot's
  # JSONL log for the opening `<promise>COMPLETE` substring — sufficient to
  # disambiguate the marker even if the JSON serializer escapes `</` as `<\/`.
  if grep -q '<promise>COMPLETE' "$LOG_FILE"; then
    break
  fi
done
