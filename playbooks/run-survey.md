# Playbook — RUN SURVEY

**Phase:** `research` (part 1) · **Reads:** `knowledge/03-survey-design.md`,
niche · **Writes:** `output/<cycle>/survey.md`.

## Purpose

Design (or revise) a survey that drives one specific business decision and
produces the raw audience language the rest of the cycle depends on.

## Steps

1. **State the decision in one line.** Start with "I'll choose…", "I'll set…", or
   "I'll launch…". If you can't, stop — you're not ready to survey.
2. **Pick 3–5 axes** from WHO / WHAT / WHEN / HOW MUCH (+ optional FORMAT, WORDS).
   For each, answer: "If I learn this, what decision will I make?" No answer →
   drop it.
3. **Pick the channel** and match the length (3–4 stories, 5–7 form, 7–10 deep
   form). Colder audience → fewer questions.
4. **Write the questions** using `templates/survey.md`. Closed: max 4 non-
   overlapping options, under 6 words each. Exactly one open question, last.
5. **Order them:** intro → WHO → WHAT/WHEN → HOW MUCH/FORMAT → OPEN → reward.
6. **Run the pre-launch checklist** from `knowledge/03`. Fix every "no."
7. **Define "enough data":** ≥30 responses for direction, ≥100 for final calls.
   Record the target and the distribution plan in the artifact.

## Output contract

`output/<cycle>/survey.md` containing: the one-line decision, the chosen axes
(each with its decision), the ordered questions, the channel, the response
target, and the distribution plan.

## Quality bar

- Every question maps to a decision; no decoration questions.
- Closed questions obey the 4-option / 6-word rules.
- One open question, worded so "yes/no" or "fine" can't answer it.
- The whole survey sounds like a person, not a corporate form.

## If responses come back

Hand off to `analyze-audience.md`. If <30 after the plan window, re-run in 2–3
weeks in a different format — don't draw conclusions from thin data; log the
blocker in `STATE.json.blocked_on`.
