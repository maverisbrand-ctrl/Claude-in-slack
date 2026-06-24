# Playbook — MEASURE

**Phase:** `measure` · **Reads:** live metrics (Whop, form analytics) ·
**Writes:** one row → `loop/metrics/metrics.csv`.

## Purpose

Turn what happened into a number, honestly. No artifact is done until its metrics
row exists — even if the numbers are zeros.

## Steps

1. **Pull the real numbers.** From Whop (views, sales, revenue, refunds) and the
   survey/lead-magnet channel (opt-ins/downloads). If `auto` + API access, read
   them programmatically; if `supervised`, read what's available and mark the
   rest `null`.
2. **Compute the rates.** `optin_rate = optins / views`, `free_to_paid_rate =
   sales / optins`. Leave `null` if an input is missing.
3. **Score the hypothesis.** Compare actuals to `STATE.json.current_hypothesis`.
   Set `hypothesis_hit` to `yes` / `no` / `partial`.
4. **Append the row** to `metrics.csv` (header order:
   `cycle,date,niche,artifact,views,optins,optin_rate,free_to_paid_rate,revenue_usd,refunds_usd,hypothesis_hit,notes`).
5. **Update totals.** `STATE.json.totals.revenue_usd += revenue`. Note in the row
   whether the cycle cleared `revenue_bar_usd`.
6. **Log & commit.** JOURNAL entry stating actual vs expected in one line.

## Output contract

- Exactly one new row in `metrics.csv`, all known fields filled, unknowns `null`.
- `hypothesis_hit` scored.
- `STATE.json` totals updated; `phase` → `learn`.

## Guardrails

- **Never fabricate a metric.** A fake number corrupts every downstream lesson.
  `null` is always better than a guess.
- If no data is available yet (product just went live), record the row with
  `null`s, set `blocked_on: "awaiting traffic"`, and revisit next cycle rather
  than inventing results.
