# The Closed Loop — Mechanics

This is the engine. `CLAUDE.md` §3 summarizes it; this file is the full spec the
agent follows. The loop has six phases. One phase per session. Each phase reads
inputs, produces one output, updates state, logs, and commits.

## State machine

```
 plan ─▶ research ─▶ produce ─▶ publish ─▶ distribute ─▶ measure ─▶ learn ─┐
   ▲                                                                        │
   └────────────────────────────────────────────────────────────────────────┘
```

`loop/STATE.json` holds the current `phase`. On each wake-up the agent reads it,
runs the matching playbook, advances `phase`, and increments `cycle` when it
wraps from `learn` back to `plan`.

| Phase | Reads | Playbook | Writes |
|-------|-------|----------|--------|
| `plan` | STATE, BACKLOG, LEARNINGS | `playbooks/plan.md` | next move → BACKLOG, hypothesis → JOURNAL |
| `research` | survey responses, niche | `playbooks/run-survey.md`, `analyze-audience.md` | `output/<cycle>/audience-map.md`, `messaging-cloud.md` |
| `produce` | audience map, knowledge/01 | `playbooks/produce-ebook.md` | `output/<cycle>/book.md` (+ assets) |
| `publish` | book, knowledge/06 | `playbooks/publish-whop.md` | live product or staged bundle; URL → STATE |
| `distribute` | messaging cloud, product URL, knowledge/08 | `playbooks/distribute.md` | posts to channels + `output/<cycle>/posts.md` |
| `measure` | live metrics | `playbooks/measure.md` | row → `metrics/metrics.csv` |
| `learn` | hypothesis vs result | `playbooks/improve.md` | lesson → LEARNINGS, playbook edits |

## Phase contract

Every phase, without exception:

1. **Read** the inputs named above. Don't skip `LEARNINGS.md`.
2. **Produce** exactly one output artifact at its expected path.
3. **Update** `STATE.json`: `phase`, `cycle`, `updated_at`, and any pointers
   (e.g. `last_artifact`, `whop_url`).
4. **Log** an entry in `JOURNAL.md` (template below).
5. **Commit & push** with a message like `cycle 3 / produce: draft funnel book`.
6. **Stop.** Don't roll into the next phase. The next wake-up handles it.

## Why one phase per session

A wrong assumption in `research` silently poisons `produce`, `publish`, and
`measure`. Running one phase per session forces each output to be committed and
inspectable before the next builds on it. Small verified moves compound; big
blind ones cascade failures. (If `autonomy: "auto"` and a cycle is trivial, the
agent may run multiple phases — but it must log and commit each separately.)

## The cycle folder

Each cycle's artifacts live under `output/<cycle>/` so nothing overwrites prior
work and every cycle stays auditable:

```
output/
  3/
    audience-map.md
    messaging-cloud.md
    book.md
    sales-page.md
    cover-brief.md
    posts.md
    hypothesis.md
```

`output/` is git-ignored for large binaries (PDF exports) but tracked for the
markdown sources — see `.gitignore`.

## JOURNAL entry template

```
## Cycle <n> · <phase> · <YYYY-MM-DD>
- Did: <one line>
- Better: <the one thing this run made better — required>
- Expected: <hypothesis or prediction, with the data it rests on>
- Output: <path>
- Next: <the phase that follows>
```

## When a phase can't complete

- **Missing input** (e.g. no survey responses yet) → don't fabricate. Log the
  blocker in `JOURNAL.md`, set a `blocked_on` field in `STATE.json`, and either
  hold or, if `plan` allows, pick an unblocked backlog item instead.
- **Ambiguous real-world action** → respect `autonomy`; stage and flag rather
  than guess.
- **Conflicting lessons** → defer to the weekly improvement pass to resolve;
  follow the higher-evidence lesson for now.

## Two schedules drive it

- **Daily** (`daily-loop.yml`) — advance one phase.
- **Weekly** (`weekly-improve.yml`) — a dedicated `learn` deep-pass across the
  week: prune `LEARNINGS.md`, refactor under-performing playbooks, sanity-check
  that `STATE.json` and the journal agree.
