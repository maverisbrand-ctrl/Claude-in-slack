# Playbook — IMPROVE (the learn phase)

**Phase:** `learn` · **Reads:** hypothesis, metrics row,
`knowledge/07-self-improvement.md` · **Writes:** lesson → `LEARNINGS.md`,
edits → playbooks. **This is where the loop compounds. Don't skip it.**

## Purpose

Convert one cycle's result into a durable improvement: a lesson, and a changed
playbook so the next session inherits it automatically.

## Steps (per cycle)

1. **Compare.** Hypothesis vs the metrics row. What did you predict, what
   happened, what's the gap?
2. **Diagnose to a cause, not a symptom.** Use the symptom→cause table in
   `knowledge/07`. "Low opt-in" is a symptom; "the cover promised a lecture" is a
   cause. Stop only when you've named something a playbook edit could fix.
3. **Score the posts.** Read `loop/metrics/posts.csv`. Which hooks drove real
   value (opt-ins/conversions, not just likes)? Mark each `keep`/`kill`/`iterate`.
   Study *why* the winner landed; the pattern becomes a note in
   `knowledge/09-voice-and-character.md` or a lesson. This is how posts get better
   over time — not by chasing engagement, but by learning what genuinely helped.
4. **Write one lesson** in `LEARNINGS.md`: *When X, do Y, because Z. (cycle N,
   metric)*. Tag it general or niche-specific.
5. **Promote it.** Edit the playbook whose behavior should change, so a future
   session does the better thing without reading the lesson. Note the cycle +
   lesson in that playbook (a one-line changelog comment). A tactic that holds
   across multiple cycles can be promoted up to `loop/PRINCIPLES.md`.
6. **Update STATE.** `totals.cycles_completed += 1`, clear
   `current_hypothesis`, set `phase` → `plan`, increment `cycle`.
7. **Log & commit.** Include the `Better:` line.

## Weekly deep-pass (run by `weekly-improve.yml`)

Across the week's cycles:

1. **Prune `LEARNINGS.md`.** Resolve conflicts (keep stronger evidence); archive
   lessons that are promoted *and* confirmed over two cycles; close stale
   hypotheses. Keep the file short enough to read in full.
2. **Refactor under-performing playbooks.** Find the procedure behind the worst
   metric trend and rewrite the weak step.
3. **Reconcile.** Confirm `STATE.json`, `JOURNAL.md`, and `metrics.csv` agree on
   cycle count and totals. Fix drift.
4. **Sanity-check for degradation** (`knowledge/07`): no fabricated metrics, no
   playbook rewritten on a single data point, niche-specific lessons not
   over-generalized.

## Output contract

- ≥1 new lesson in `LEARNINGS.md`, in the required format, evidence-cited.
- ≥1 playbook edited (or an explicit note that this cycle's lesson confirms an
  existing playbook and needs no change).
- `STATE.json` advanced to the next cycle's `plan`.

## Quality bar

- The lesson is concrete enough to follow without the original data in hand.
- A playbook actually changed — or you justified why none needed to.
- Evidence required: don't rewrite the method on one noisy cycle.
