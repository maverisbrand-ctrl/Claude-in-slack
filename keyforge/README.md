# keyforge

Score and optimise keyboard layouts **for a specific physical device**, on
**your own text**, with the cost function's weights exposed so you can see what
each one actually changes.

Pure Python 3.11, no dependencies. A full optimisation run takes a few seconds.

The premise: a layout is not good or bad on its own, it is an answer to a
geometry and a corpus. Change the hardware and the answer changes. Most layout
tools quietly assume a flat board with evenly spaced keys, which is exactly the
assumption a keypad with keys folded around the fingers breaks.

## Quickstart

```bash
cd keyforge

# what does QWERTZ actually cost, on German + English mixed 60/40?
python3 -m kf score \
  --geometry geometry/flat_3x11.json \
  --layout   layouts/qwertz.json \
  --corpus   corpus/sample_de.txt:0.6 corpus/sample_en.txt:0.4

# search for something better on the same hardware
python3 -m kf optimize \
  --geometry geometry/flat_3x11.json \
  --like     layouts/qwertz.json \
  --corpus   corpus/sample_de.txt:0.6 corpus/sample_en.txt:0.4 \
  --out      layouts/mine.json

# side by side
python3 -m kf compare \
  --geometry geometry/flat_3x11.json \
  --corpus   corpus/sample_de.txt:0.6 corpus/sample_en.txt:0.4 \
  --layout   layouts/qwertz.json --layout layouts/mine.json
```

`--corpus path:weight` blends sources **after** normalising each one, so a big
English file and a small German one mix at the ratio you asked for rather than
at whatever ratio their file sizes happen to be. That is the whole mixed-language
story: point it at your own writing in the proportion you actually use.

## The cost model

Seven numbers, each reported separately so you can see which one a change moved.

| component | what it measures |
|---|---|
| `travel` | distance from the finger's resting key, per keypress |
| `effort` | static cost of a key: finger strength and awkwardness |
| `sfb` | same finger twice in a row, scaled by how far it has to jump |
| `same_hand` | consecutive keys on one hand, moving outward |
| `roll` | consecutive keys on one hand, moving pinky→index (a bonus, so negative) |
| `lateral` | row jumps within a hand |
| `fatigue` | how unevenly the work is spread across the fingers |

The split that matters is **effort vs. fatigue**.

*Effort* is per keypress: weak finger, awkward key, you pay every time you hit
it. *Fatigue* is about distribution — it is at its minimum (1.0) when every
finger carries a share of the total load proportional to its strength, and it
grows superlinearly when one finger carries more than its share.

Two layouts can have identical effort while one of them routes a fifth of every
keystroke through a pinky. Only `fatigue` sees that. If the goal is typing all
day rather than typing fast for a minute, this is the weight to raise.

Weights live in a JSON file (`--weights`), and `python3 -m kf weights` prints
the defaults as a starting point. Two examples are included:

- `weights/travel_only.json` — fatigue off, the classic distance-minimising result
- `weights/all_day.json` — fatigue heavily weighted, travel discounted

## Describing your own device

A geometry file is the only place that knows what a keyboard looks like. Nothing
in the optimiser does. New hardware means a new JSON file and nothing else.

```jsonc
{
  "name": "my keypad",
  "fingers": {
    "LP": {"hand": "L", "strength": 0.55, "column": 0},  // column 0 = pinky
    "LI": {"hand": "L", "strength": 1.00, "column": 3},  //        3 = index
    "RT": {"hand": "R", "strength": 0.85, "column": 4}   //        4 = thumb
  },
  "keys": [
    {"id": "LI_h", "x": 3.0,  "y": 1.0,  "finger": "LI", "home": true},
    {"id": "LI_u", "x": 3.0,  "y": 0.72, "finger": "LI", "awkward": 1.05},
    {"id": "RT_a", "x": 5.6,  "y": 2.0,  "finger": "RT", "home": true, "pin": " "}
  ]
}
```

- `x`, `y` are in key-spacing units. On a flat board neighbours are 1.0 apart.
  On a keypad whose keys wrap around the finger they are more like 0.3, because
  the key comes to the finger instead of the finger travelling to the key.
- Every finger needs exactly one `home` key.
- `awkward` is the multiplier for discomfort that position alone does not
  capture — a key that needs an uncomfortable curl, a stretch across a gap.
- `pin` locks a character to a key and takes it out of the search. Space on a
  thumb is the usual case.
- `column` sets roll direction: pinky→index counts as an inward roll and gets
  the bonus, the other direction gets the `same_hand` penalty.

This format is deliberately plain enough to write in conversation with an AI:
describe your device out loud — how many keys per finger, how far each one is,
which ones a mod removes — and have the JSON written for you. That is the
intended workflow, not hand-editing coordinates.

Three geometries ship as examples:

- `flat_3x11.json` — an ordinary staggered board, idealised. The reference.
- `curved_keypad.json` — 36 keys folded around the fingers, reach ~0.3 units.
- `curved_keypad_trackball.json` — same device with the right index cluster
  partly removed for a trackball. 34 keys, so exactly as many free keys as
  characters: the mod costs you your spares, and the search works around it.

## What the sample data already shows

Directional only — the bundled corpus is ~4,000 characters and the geometries
are estimates, not measurements of a real device. Re-run it on your own text and
your own numbers before believing any of it.

**1. QWERTZ is about 21% more expensive than a searched layout** on the flat
reference board, with same-finger bigrams dropping ~90%. The worst offenders it
finds on QWERTZ are `de`, `un`, `rt` — which is the known real weakness of that
layout, so the model is at least not lying about the easy cases.

**2. Curving the keyboard changes which component dominates.** On the flat
board, travel is ~19% of the total cost. On the curved keypad it collapses to
~5%, and fatigue becomes over half. Once the hardware removes the distance, the
distance stops being the thing worth optimising.

**3. The interesting one — better hardware makes an explicit fatigue term more
necessary, not less.** On the flat board, optimising for pure travel already
produces reasonably balanced fingers (pinky loads 7.2% and 4.0% against a 7.7%
fair share). Distance acts as an accidental load-spreader: there are only so
many cheap keys, so the work has to go somewhere. On the curved keypad, where
every key is cheap, that pressure disappears and pure-travel optimisation dumps
work onto the strong fingers — the right pinky falls to **1.2%** of load against
a 6.9% fair share. Turning the fatigue weight up pulls every finger back to
within about one point of fair, and on that geometry it costs *nothing*: travel
and same-finger bigrams both came out slightly better, not worse.

So the "wrap the keyboard around the hand" idea and the "optimise the layout for
fatigue" idea are not two independent improvements that add up. The first one
removes the mechanism that was giving you the second one for free, and you have
to put it back deliberately.

## Not in here yet

Honest list of what the model does not see, roughly in order of how much it
would change the answers:

- **Trigrams.** Redirects — three keys on one hand that change direction
  mid-sequence — are a real cost and need three-character statistics. The
  bigram machinery generalises, this is the obvious next lever.
- **Shift, layers, thumb combos.** Everything here is one flat character set on
  one layer. Capitals and symbols are folded away by the corpus normaliser.
- **Alternate fingerings.** A key is owned by exactly one finger. Real typists
  cheat, especially around the index columns.
- **Measured strengths.** The `strength` values are plausible guesses. They
  drive the entire fatigue component, so they are the first thing worth
  replacing with something you actually tested.
- **Learning cost.** The search does not care how far its answer is from what
  your hands already know.
