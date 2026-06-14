# Closed-Loop Claude — Autonomous E-Book Business

This repository **is** an autonomous business. It is a self-operating Claude
system that researches an audience, writes short high-converting e-books,
publishes them on [Whop](https://whop.com), measures what happens, and then
rewrites its own playbooks so the next cycle is better than the last.

It is designed to run **unattended** on a schedule. You point it at a niche,
give it the credentials it needs, and it works the loop on its own — planning,
producing, publishing, measuring, and learning — committing every artifact and
every lesson back to this repo so nothing is lost when the container resets.

## The closed loop

```
        ┌────────────────────────────────────────────────┐
        │                                                  │
        ▼                                                  │
   1. PLAN  ──▶  2. RESEARCH  ──▶  3. PRODUCE  ──▶  4. PUBLISH
   pick the      survey the         write the         ship the
   next move     audience           funnel book       offer to Whop
        ▲                                                  │
        │                                                  ▼
   6. LEARN  ◀────────────────────────────────────  5. MEASURE
   rewrite the playbooks,                            pull the numbers,
   promote what worked                               read the signal
```

Each pass through the loop produces three things: **an artifact** (a survey, a
book, a sales page), **a measurement** (what the numbers said), and **a lesson**
(what to do differently). The lesson is the point. A business that only ships is
a treadmill; a business that ships *and learns* compounds.

## How it stays alive between runs

The container is ephemeral — it is wiped between sessions. So the system's
entire memory lives in version-controlled files:

| File | Role |
|------|------|
| `CLAUDE.md` | The operating manual. Read first, every session. |
| `loop/STATE.json` | The current state of the business. The single source of truth. |
| `loop/BACKLOG.md` | The prioritized queue of what to do next. |
| `loop/JOURNAL.md` | Append-only log of every cycle. The diary. |
| `loop/LEARNINGS.md` | Promoted, durable lessons that change behavior. |
| `loop/metrics/metrics.csv` | The numbers, one row per measured artifact. |
| `knowledge/` | The craft — how to write, prompt, sell, and improve. |
| `playbooks/` | Step-by-step procedures the agent follows and edits. |
| `templates/` | Reusable scaffolds for books, surveys, covers, CTAs. |

## Running it

**Automatically (the intended mode).** Scheduled GitHub Actions in
`.github/workflows/` wake the agent on a cadence — a daily loop tick and a
weekly self-improvement pass. They require repository secrets
(`ANTHROPIC_API_KEY`, and optionally `WHOP_API_KEY`). See
[`docs/SETUP.md`](docs/SETUP.md).

**Manually.** Open this repo in Claude Code and say *"Run one loop cycle."* The
agent reads `CLAUDE.md`, looks at `loop/STATE.json` and `loop/BACKLOG.md`, picks
the next move, executes the relevant playbook, and commits the result.

## Where to start reading

1. [`CLAUDE.md`](CLAUDE.md) — the brain. Everything routes from here.
2. [`loop/LOOP.md`](loop/LOOP.md) — the closed loop, in detail.
3. [`knowledge/00-index.md`](knowledge/00-index.md) — the craft library.
4. [`docs/SETUP.md`](docs/SETUP.md) — wiring up the automation and credentials.

> The knowledge in `knowledge/` is distilled from a funnel-book method, an
> audience-analysis method, and a survey-design method, then combined with
> prompt-engineering and concise-writing craft. It is the raw material the
> system uses to make itself better.
