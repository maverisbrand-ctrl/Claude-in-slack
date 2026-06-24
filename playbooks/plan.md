# Playbook — PLAN

**Phase:** `plan` · **Reads:** STATE, BACKLOG, LEARNINGS, metrics · **Writes:**
next move → BACKLOG, hypothesis → JOURNAL & STATE.

## Purpose

Choose the single next move that most advances the mission, and frame it as a
testable bet. Planning is cheap; a wrong move is not. Spend the time here.

## Steps

1. **Read the state.** `STATE.json` (phase, niche, autonomy, totals,
   blocked_on), the top of `BACKLOG.md`, all of `LEARNINGS.md`, the last metrics
   row.
2. **If no niche is set:** choose one. Criteria — a reachable audience, evident
   willingness to pay, and a pain you can name in one sentence. Write it to
   `STATE.json.niche`. Don't lock it until a cycle proves it.
3. **Pick the one move.** The smallest action that unblocks the most progress.
   Usually it's just "advance to the next phase," but if a blocker exists, the
   move is to clear it.
4. **Write the hypothesis.** State what you expect this cycle to produce and why,
   citing data (a survey count, a metric, a learning). No data yet? Cite the
   strongest seed principle and mark it `(prior)`. Save to
   `STATE.json.current_hypothesis` and the JOURNAL entry.
5. **Order the backlog.** Put the chosen move at the top of "Now." Move anything
   completed to "Done" with its cycle number.
6. **Advance.** Set `phase` to the next phase, update `updated_at`, log, commit.

## Output contract

- `STATE.json`: `niche` set (if it wasn't), `current_hypothesis` written, `phase`
  advanced.
- `BACKLOG.md`: top item is the chosen move, clearly the next phase's work.
- `JOURNAL.md`: a `plan` entry with the hypothesis and the data behind it.

## Quality bar

- The hypothesis is falsifiable — a number could prove it wrong.
- The move is one phase's worth of work, not five.
- Every claim about the audience cites a source (survey, metric, or `(prior)`).
