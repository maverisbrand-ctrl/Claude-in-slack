# 07 — Self-Improvement

The closed loop is the whole point. Producing and publishing without learning is
a treadmill — effort with no compounding. This file is the theory of how the
system gets better, and how to keep it from quietly degrading.

## Why a closed loop compounds

An open loop ships and forgets. Each cycle starts from the same place, so results
are flat — the business is only as good as the operator's fixed instincts.

A closed loop ships, *measures*, and *changes the instructions.* Each cycle
starts from a slightly better playbook than the last. Improvements don't
evaporate when the container resets — they're written into the procedures, so a
future session inherits them without having seen the data. That's compounding:
the system's floor rises every cycle.

## The learning unit: hypothesis → result → lesson

Every cycle is an experiment, whether you name it or not. Make it explicit:

1. **Hypothesis.** Before producing, write what you expect and why, citing the
   audience data. "Opt-in ≥ 30% because the cover promises the sharpest pain from
   the survey (12 of 40 used this phrase)." Record it in `JOURNAL.md`.
2. **Result.** After measuring, record the actual number in `metrics.csv`.
3. **Lesson.** Compare. Diagnose the *gap* to a cause. Write one actionable
   lesson and change a playbook.

No hypothesis → no learning, just noise. A result you didn't predict can't teach
you anything except "I wasn't paying attention."

## Symptom vs cause

The single most important discipline. Metrics report symptoms; lessons must name
causes.

| Symptom (the metric) | Possible cause (the lesson) |
|----------------------|------------------------------|
| Low opt-in rate | The cover/headline promised a lecture, not a recognition |
| High opt-in, low free→paid | The trap is weak or the CTA is buried |
| High conversion, low volume | Top-of-funnel reach is the constraint, not the offer |
| Refunds / churn | The offer over-promised vs the book's actual shift |

A lesson attached to a symptom ("get more opt-ins") changes nothing. A lesson
attached to a cause ("promise a recognition, not a lecture, on the cover")
changes the produce playbook — and every future book.

## Writing a durable lesson

Format, in `loop/LEARNINGS.md`:

> **When X, do Y, because Z.** (cycle N, metric)

- **X** is the trigger — when a future session should apply it.
- **Y** is the action — concrete enough to follow without the original context.
- **Z** is the evidence — the metric and cycle that justify it.

Example: *"When the niche skews under $300 on HOW MUCH, launch a $19 book before
any premium tier — premium converted 0/120 in cycle 3."*

A lesson that doesn't fit this shape is a feeling, not a lesson. Don't promote it.

## Promote, don't just note

A lesson sitting in `LEARNINGS.md` still requires a human to remember it. The real
win is **editing the playbook** so the improved behavior is the default. After
writing a lesson, ask: *which procedure should change so a future session does
this automatically, without reading this lesson?* Make that edit. The learnings
file is the audit trail; the playbooks are where behavior actually lives.

## Keep the memory clean

Memory rots if it only grows. The weekly improvement pass
(`playbooks/improve.md`) prunes:

- **Conflicting lessons** — keep the one with stronger evidence; delete the other.
- **Superseded lessons** — once promoted into a playbook *and* confirmed over two
  cycles, the lesson can be archived; the playbook now carries it.
- **Stale hypotheses** — close out experiments that never got enough data.

`LEARNINGS.md` must stay short enough to read in full at the start of a session.
If it doesn't, it's not memory — it's clutter, and a future session will skip it.

## Guard against degradation

A self-modifying system can get *worse.* Protect against it:

- **Never fabricate a metric** to make a cycle look good. One fake number
  corrupts every lesson downstream.
- **Require evidence to change a playbook.** One bad cycle is noise; a pattern
  over two or three is signal. Don't rewrite the method on a single data point.
- **Keep a changelog.** Every playbook edit notes the cycle and lesson that drove
  it, so a regression can be traced and reverted.
- **Don't over-fit to one niche.** A lesson learned in one audience may not
  transfer. Tag lessons as niche-specific or general.

## The aspiration

The test of this system: a session six months from now, reading only the
playbooks — never the data — produces a better book, at a better price, with a
sharper hook, than the session that wrote this file. If that's true, the loop is
closed and compounding. If it's not, the `learn` phase is where to fix it.
