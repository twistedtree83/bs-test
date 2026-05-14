#!/bin/bash

# ralph.sh — Codeboard's autonomous Ralph Wiggum loop.
#
# This is the codeboard-specific edition. Banners, defaults, and reaper
# pattern reference codeboard's stack (Vitest, pnpm verify, etc.). For the
# generic Ralph kit, see snarktank/ralph.
#
# Adapted from snarktank/ralph (github.com/snarktank/ralph).
# Original technique: Geoffrey Huntley (ghuntley.com/ralph/).
#
# Usage:
#   ./scripts/ralph.sh              # uses DEFAULT_MAX_ITERATIONS from ralph.config
#   ./scripts/ralph.sh 20           # override iteration cap
#   ./scripts/ralph.sh 50           # overnight runs
#
# Source of truth: scripts/RALPH_PROMPT.md (+ scripts/ralph.config).
# Never read in-loop: scripts/archive/** (sibling-project history).
#
# This script runs SOLO Ralph (one agent at a time). For multi-agent swarm
# runs after issue #11 ships the kanban, use the codeboard Next.js app's
# "Spawn 3 agents" button — it spawns scripts/ralph-swarm-worker.sh per slot
# in tmux. Pre-swarm bootstrap and post-failure recovery happen here.

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

CONFIG_FILE="$SCRIPT_DIR/ralph.config"
PROMPT_FILE="$SCRIPT_DIR/RALPH_PROMPT.md"
PROGRESS_FILE="$SCRIPT_DIR/progress.txt"

# Defaults — overridden by scripts/ralph.config.
PROJECT_NAME="codeboard"
WORK_BRANCH="ralph/work"
VERIFY_CMD="pnpm verify"
DEFAULT_MAX_ITERATIONS=10
STALE_TEST_WORKER_PATTERN="vitest|jest"
STALE_TEST_WORKER_AGE_SECONDS=1800
STALE_RALPH_CLAUDE_AGE_SECONDS=1800
ITERATION_SLEEP_SECONDS=2

if [ -f "$CONFIG_FILE" ]; then
  # shellcheck disable=SC1090
  source "$CONFIG_FILE"
else
  echo "Error: $CONFIG_FILE not found. Cannot run." >&2
  exit 1
fi

if [ ! -f "$PROMPT_FILE" ]; then
  echo "Error: $PROMPT_FILE not found." >&2
  exit 1
fi

MAX_ITERATIONS="$DEFAULT_MAX_ITERATIONS"
if [[ "$1" =~ ^[0-9]+$ ]]; then
  MAX_ITERATIONS="$1"
fi

if [ ! -f "$PROGRESS_FILE" ]; then
  {
    echo "# Codeboard — Ralph Progress Log"
    echo "Started: $(date -u +%Y-%m-%dT%H:%M:%SZ)"
    echo "---"
  } > "$PROGRESS_FILE"
fi

CLAUDE_BIN="$(command -v claude || echo /usr/local/bin/claude)"
PROMPT_CONTENT="$(cat "$PROMPT_FILE")"

echo ""
echo "Codeboard — Ralph Wiggum Loop"
echo "Max iterations: $MAX_ITERATIONS"
echo "Prompt:    $PROMPT_FILE"
echo "Progress:  $PROGRESS_FILE"
echo ""

# Reaper helpers (ancestor_pid_chain, reap_orphan_claudes, reap_ralph_zombies,
# reap_stale_test_workers) live in scripts/lib/reaper.sh so ralph-swarm-worker.sh
# can source the same logic.
REAPER_LIB="$SCRIPT_DIR/lib/reaper.sh"
if [ ! -f "$REAPER_LIB" ]; then
  echo "Error: $REAPER_LIB not found. Cannot run." >&2
  exit 1
fi
# shellcheck disable=SC1090
source "$REAPER_LIB"

# Startup zombie sweep — FULL (P1+P2+P3). Catches leftovers from any prior
# crashed ralph.sh run, including stuck-but-parented claudes. Safe here
# because solo Ralph has no concurrent siblings at startup.
reap_ralph_zombies

for i in $(seq 1 "$MAX_ITERATIONS"); do
  echo "==============================================================="
  echo " Codeboard — Iteration $i of $MAX_ITERATIONS"
  echo " $(date -u +%Y-%m-%dT%H:%M:%SZ)"
  echo "==============================================================="
  echo ""

  # Per-iteration sweep — ORPHAN-ONLY (P1+P2). Catches mid-run orphans from
  # the previous iteration's claude. Skips P3 (stale-claude-by-age) because
  # the user might run ralph.sh while a swarm slot is also active; killing
  # a sibling's >30min claude would torpedo legitimate work.
  reap_orphan_claudes
  reap_stale_test_workers

  TMPFILE=$(mktemp)
  ESCAPED_BIN=$(printf '%q' "$CLAUDE_BIN")
  ESCAPED_PROMPT=$(printf '%q' "$PROMPT_CONTENT")
  (cd "$PROJECT_DIR" && script -q -e -c "$ESCAPED_BIN --dangerously-skip-permissions $ESCAPED_PROMPT" "$TMPFILE") || true
  OUTPUT=$(sed 's/\x1b\[[0-9;]*[mGKHFJK]//g; s/\r//g' "$TMPFILE")
  rm -f "$TMPFILE"

  if echo "$OUTPUT" | grep -q "<promise>COMPLETE</promise>"; then
    echo ""
    echo "Codeboard Ralph completed all ready-for-agent issues at iteration $i of $MAX_ITERATIONS."
    exit 0
  fi

  if echo "$OUTPUT" | grep -q "^WAITING:"; then
    echo ""
    echo "Codeboard Ralph is waiting on a HITL task. Review the latest output and progress.txt."
    exit 0
  fi

  echo ""
  echo "Iteration $i complete. Sleeping ${ITERATION_SLEEP_SECONDS}s..."
  sleep "$ITERATION_SLEEP_SECONDS"
done

echo ""
echo "Codeboard Ralph reached max iterations ($MAX_ITERATIONS) without completing."
echo "Check $PROGRESS_FILE for status."
exit 1
