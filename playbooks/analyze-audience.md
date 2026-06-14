# Playbook — ANALYZE AUDIENCE

**Phase:** `research` (part 2) · **Reads:** survey responses,
`knowledge/02-audience-analysis.md` · **Writes:** `output/<cycle>/audience-map.md`,
`output/<cycle>/messaging-cloud.md`.

## Purpose

Turn raw survey answers into an audience map and a messaging cloud — the inputs
that let the produce phase write from reality instead of from your head.

## Steps

1. **Read everything once, no conclusions.** Just observe what repeats, what
   feels emotional, which problems recur.
2. **Extract exact language.** Second pass: pull the strongest phrases verbatim
   into a quotes list. Don't paraphrase. This list is reused on every page and
   sales asset.
3. **Segment.** Demographics (gender, location, income → purchasing power) and
   behavioral segments (Point A: beginner / stuck / burned out / scaling).
4. **Work the questions** per `knowledge/02`: emotional pressure (today's pain),
   external + internal obstacles, previous attempts and *why* they failed (→
   positioning), Point B (push past "more money" to its emotional meaning), fears,
   purchase hesitations, trust triggers.
5. **Separate frequent from sharp problems.** Promote the sharp ones — emotional
   weight + commercial value + strategic relevance — as lead angles.
6. **Build the audience map** (`templates/audience-map.md`): segments, Point A,
   strongest pains, fears, Point B, objections, failed attempts, trust triggers,
   exact phrases.
7. **Build the messaging cloud** (`templates/messaging-cloud.md`): pain angles,
   transformation promise, emotional hooks, objections to close, proof points,
   urgency angles, ready language.
8. **Derive launch decisions:** price tier (WHO + HOW MUCH), topic + urgency
   (WHEN + WHAT), complexity (beginner vs advanced), and how to handle skepticism.
   Record these — they constrain produce and publish.

## Output contract

- `audience-map.md` — all nine sections filled, every pain/fear/objection backed
  by at least one verbatim quote.
- `messaging-cloud.md` — each element populated with the audience's own words.
- A short "launch decisions" block: price tier, topic, complexity level.
- `STATE.json.pointers.audience_map` set to the map path.

## Quality bar

- No invented audience facts. Every claim traces to a quote or a count.
- The "one reader" for the book is now answerable in plain language.
- If data is thin (<30), label outputs as direction, not truth.
