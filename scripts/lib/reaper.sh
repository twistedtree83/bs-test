#!/bin/bash

# reaper.sh — shared zombie-reaping helpers for codeboard's Ralph runners.
#
# Sourced by both scripts/ralph.sh (solo Ralph) and scripts/ralph-swarm-worker.sh
# (multi-slot swarm). Two public reaper APIs:
#
#   reap_orphan_claudes  — patterns (1) + (2) only. ALWAYS safe to call:
#                          at startup, between iterations, with sibling slots
#                          running concurrently. No age threshold = no risk
#                          of killing a busy sibling slot's claude.
#
#   reap_ralph_zombies   — patterns (1) + (2) + (3). SAFE AT STARTUP ONLY in
#                          concurrent contexts. Pattern (3) kills any claude
#                          older than STALE_RALPH_CLAUDE_AGE_SECONDS that
#                          isn't in our ancestor chain — which includes a
#                          sibling swarm slot's legitimately-long-running
#                          claude. Use this only when no sibling slots are
#                          active yet (i.e. solo Ralph startup, or the FIRST
#                          swarm slot at swarm startup).
#
# Plus:
#   reap_stale_test_workers — vitest/jest cleanup, always safe.
#
# Required env (set by the sourcing script's ralph.config):
#   STALE_RALPH_CLAUDE_AGE_SECONDS  — age above which a still-parented claude
#                                     counts as "stuck" (pattern 3 only).
#   STALE_TEST_WORKER_PATTERN       — regex matching stale test workers.
#   STALE_TEST_WORKER_AGE_SECONDS   — age threshold for test workers.
#
# Self-protection: every kill candidate is filtered against
# ancestor_pid_chain() so the sourcing script, its parent shell, and any
# claude that legitimately spawned us are never SIGKILLed — even though the
# operator's interactive `claude` Code session shares the exact command line.

# Build a regex matching this script's ancestor PID chain (self → parent →
# parent's parent → ...). Walks at most 16 hops, stopping at init (PID 1).
ancestor_pid_chain() {
  local chain="$$"
  local cur="$$"
  for _ in $(seq 1 16); do
    cur="$(ps -o ppid= -p "$cur" 2>/dev/null | tr -d ' ')"
    [ -z "$cur" ] && break
    [ "$cur" = "0" ] && break
    [ "$cur" = "1" ] && break
    chain="$chain|$cur"
  done
  echo "$chain"
}

# Pattern (1) + (2): always-safe orphan reap.
#   (1) Orphaned claude — `claude --dangerously-skip-permissions` whose
#       parent died (PPID=1, adopted by init). Unambiguous leftovers; killed
#       regardless of age.
#   (2) Other ralph.sh instances — any `bash …/ralph.sh` PID that is NOT in
#       our ancestor chain. Catches accidental double-starts of solo Ralph.
#       `[r]alph\.sh` is the literal filename match; the swarm worker
#       (`ralph-swarm-worker.sh`) is excluded by the negative-grep below.
reap_orphan_claudes() {
  local chain
  chain="$(ancestor_pid_chain)"
  local killed=0

  # (1) Orphaned claude — PPID=1, no age threshold.
  while read -r pid; do
    [ -z "$pid" ] && continue
    [[ "$pid" =~ ^(${chain})$ ]] && continue
    if kill -KILL "$pid" 2>/dev/null; then
      killed=$((killed + 1))
    fi
  done < <(ps -eo pid,ppid,args --no-headers \
    | awk '$2 == 1 && /claude --dangerously-skip-permissions/ && !/awk|grep/ { print $1 }')

  # (2) Other ralph.sh instances — exclude our chain AND ralph-swarm-worker.
  while read -r pid; do
    [ -z "$pid" ] && continue
    [[ "$pid" =~ ^(${chain})$ ]] && continue
    if kill -KILL "$pid" 2>/dev/null; then
      killed=$((killed + 1))
    fi
  done < <(ps -eo pid,args --no-headers \
    | awk '/[r]alph\.sh/ && !/awk|grep|ralph-swarm/ { print $1 }')

  if [ "$killed" -gt 0 ]; then
    echo "[reaper] killed $killed orphan claude/ralph process(es)"
  fi
}

# Pattern (1) + (2) + (3): full reap. STARTUP-ONLY in concurrent contexts.
#   (3) Stale claude — `claude --dangerously-skip-permissions` older than
#       STALE_RALPH_CLAUDE_AGE_SECONDS that is NOT in our ancestor chain.
#       Catches still-parented but stuck processes from prior runs. WARNING:
#       in a swarm, a sibling slot's legitimately-long-running claude is also
#       "not in our chain" and would be killed. Only call this when no
#       siblings are active yet.
reap_ralph_zombies() {
  reap_orphan_claudes
  local chain
  chain="$(ancestor_pid_chain)"
  local killed=0

  # (3) Stale claude — older than STALE_RALPH_CLAUDE_AGE_SECONDS, exclude our chain.
  local stale_age="${STALE_RALPH_CLAUDE_AGE_SECONDS:-1800}"
  while read -r pid; do
    [ -z "$pid" ] && continue
    [[ "$pid" =~ ^(${chain})$ ]] && continue
    if kill -KILL "$pid" 2>/dev/null; then
      killed=$((killed + 1))
    fi
  done < <(ps -eo pid,etimes,args --no-headers \
    | awk -v age="$stale_age" \
        '$2 > age && /claude --dangerously-skip-permissions/ && !/awk|grep/ { print $1 }')

  if [ "$killed" -gt 0 ]; then
    echo "[reaper] killed $killed stale claude process(es)"
  fi
}

# Reap stale Vitest/Jest workers. When a parent shell dies mid-test-run,
# Vitest workers stay alive pinning ~2-3% RAM each. Multiple bad sessions =
# OOM. Threshold = STALE_TEST_WORKER_AGE_SECONDS; legitimate runs finish in
# seconds. Pattern = STALE_TEST_WORKER_PATTERN.
reap_stale_test_workers() {
  local pat="${STALE_TEST_WORKER_PATTERN:-}"
  [ -z "$pat" ] && return 0
  local age="${STALE_TEST_WORKER_AGE_SECONDS:-1800}"
  local killed=0
  while read -r pid; do
    [ -z "$pid" ] && continue
    if kill -KILL "$pid" 2>/dev/null; then
      killed=$((killed + 1))
    fi
  done < <(ps -eo pid,etimes,args --no-headers \
    | awk -v age="$age" -v pat="$pat" \
        '$2 > age && $0 ~ pat && !/awk|grep|claude/ { print $1 }')
  if [ "$killed" -gt 0 ]; then
    echo "[reaper] killed $killed stale test worker(s)"
  fi
}
