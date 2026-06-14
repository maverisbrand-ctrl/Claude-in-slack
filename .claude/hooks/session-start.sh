#!/usr/bin/env bash
# SessionStart briefing hook for the autonomous e-book business.
# Opt-in: enabled only when .claude/settings.json references it (see
# .claude/settings.example.json). It prints the current state of the business so
# every session — human or scheduled — starts oriented, without re-reading
# everything. It is read-only; it changes nothing.
set -euo pipefail
cd "$(git rev-parse --show-toplevel 2>/dev/null || echo .)"

echo "=== Closed-Loop Claude — session briefing ==="
echo

if [ -f loop/STATE.json ]; then
  echo "--- STATE (loop/STATE.json) ---"
  if command -v jq >/dev/null 2>&1; then
    jq '{cycle, phase, autonomy, niche, blocked_on, totals}' loop/STATE.json
  else
    grep -E '"(cycle|phase|autonomy|niche|blocked_on)"' loop/STATE.json || cat loop/STATE.json
  fi
  echo
fi

echo "--- Next move (top of loop/BACKLOG.md) ---"
[ -f loop/BACKLOG.md ] && awk '/^## Now/{f=1;next} /^## /{f=0} f && NF' loop/BACKLOG.md | head -n 6
echo

echo "--- Last journal entry ---"
[ -f loop/JOURNAL.md ] && awk '/^## /{h=NR} END{}' loop/JOURNAL.md >/dev/null; \
  tac loop/JOURNAL.md 2>/dev/null | awk '/^## /{c++} c==1{print} c==2{exit}' | tac
echo

echo "Reminder: read CLAUDE.md, run ONE phase well, update STATE + JOURNAL,"
echo "append metrics if measuring, write a lesson if learning, then commit and stop."
echo "============================================="
