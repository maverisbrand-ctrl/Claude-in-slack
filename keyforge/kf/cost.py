"""What makes a layout expensive.

Six components, each with its own weight, each reported separately so you can
see which one a change actually moved. The interesting split is between
`effort` and `fatigue`:

  effort   is per keypress. Weak finger, awkward key, pay every time.
  fatigue  is about the *distribution* of work across fingers. It is minimal
           when each finger carries a share proportional to its strength, and
           it grows superlinearly when one finger carries more than its share.

Two layouts can have identical effort while one of them quietly routes a
quarter of all keystrokes through the right pinky. Only fatigue sees that, and
it is the component to raise if the goal is typing all day rather than typing
fast for a minute.
"""

from __future__ import annotations

import json

from .geometry import Geometry

DEFAULT_WEIGHTS = {
    "travel": 1.0,       # distance from the finger's resting key
    "sfb": 3.0,          # same finger twice in a row, scaled by how far it jumps
    "effort": 1.0,       # static per-key cost: finger strength and awkwardness
    "fatigue": 1.5,      # imbalance of load across fingers
    "fatigue_gamma": 2.0,  # >1 makes overloading a single finger hurt faster
    "same_hand": 0.3,    # consecutive keys on one hand, outward direction
    "roll_bonus": -0.4,  # same hand moving pinky -> index, the comfortable case
    "lateral": 0.5,      # row jumps within a hand
}


def load_weights(path: str | None) -> dict:
    w = dict(DEFAULT_WEIGHTS)
    if path:
        with open(path, encoding="utf-8") as fh:
            w.update(json.load(fh))
    return w


class CostModel:
    """Pre-resolves everything that depends only on geometry + weights.

    After construction a layout is scored purely by table lookup, which is what
    makes tens of thousands of annealing steps affordable in plain Python.
    """

    def __init__(self, geom: Geometry, weights: dict):
        self.geom = geom
        self.w = weights
        n = len(geom.keys)

        # Per-key cost of a single press, ignoring what came before.
        self.unit = [
            weights["travel"] * geom.d_home[i] + weights["effort"] * geom.effort[i]
            for i in range(n)
        ]

        # Per-key-pair cost of typing key i then key j.
        self.pair = [[0.0] * n for _ in range(n)]
        for i, ki in enumerate(geom.keys):
            fi = geom.fingers[ki.finger]
            for j, kj in enumerate(geom.keys):
                fj = geom.fingers[kj.finger]
                c = 0.0
                if ki.finger == kj.finger:
                    if i != j:
                        # The finger never gets to return home in between.
                        c += weights["sfb"] * (1.0 + Geometry.dist(ki, kj))
                elif fi.hand == fj.hand:
                    if fj.column > fi.column:
                        # Inward roll. Adjacent fingers roll better than skips.
                        adj = 1.0 if fj.column - fi.column == 1 else 0.6
                        c += weights["roll_bonus"] * adj
                    else:
                        c += weights["same_hand"]
                    c += weights["lateral"] * abs(ki.y - kj.y)
                # Different hands costs nothing: alternation is the good case.
                self.pair[i][j] = c

        # Each finger's fair share of the total typing load. Only fingers that
        # actually own a key on this device count — a declared but unused finger
        # would otherwise soak up capacity and make everyone else look overloaded.
        self.used = {k.finger for k in geom.keys}
        total_strength = sum(geom.fingers[f].strength for f in self.used)
        self.capacity = {
            fid: geom.fingers[fid].strength / total_strength for fid in self.used
        }
        self.key_finger = [k.finger for k in geom.keys]

    # -- fatigue -----------------------------------------------------------

    def fatigue_term(self, finger: str, load: float) -> float:
        cap = self.capacity[finger]
        if cap <= 0:
            return 0.0
        # Incremental updates in the optimiser can drift a hair below zero, and
        # a negative base with a fractional exponent silently goes complex.
        return cap * (max(load, 0.0) / cap) ** self.w["fatigue_gamma"]

    def fatigue(self, loads: dict[str, float]) -> float:
        """1.0 when every finger carries exactly its share; higher otherwise."""
        return sum(self.fatigue_term(f, l) for f, l in loads.items())

    # -- scoring -----------------------------------------------------------

    def loads(self, pos: dict[str, int], unigrams: dict[str, float]) -> dict[str, float]:
        loads = {fid: 0.0 for fid in self.used}
        total = 0.0
        for ch, key in pos.items():
            p = unigrams.get(ch, 0.0)
            loads[self.key_finger[key]] += p
            total += p
        if total > 0:
            loads = {f: l / total for f, l in loads.items()}
        return loads

    def breakdown(self, pos: dict[str, int], stats) -> dict[str, float]:
        """Unweighted component values, plus the weighted total."""
        g = self.geom
        travel = effort = 0.0
        for ch, key in pos.items():
            p = stats.unigrams.get(ch, 0.0)
            travel += p * g.d_home[key]
            effort += p * g.effort[key]

        sfb = same_hand = roll = lateral = 0.0
        for (a, b), p in stats.bigrams.items():
            ia, ib = pos.get(a), pos.get(b)
            if ia is None or ib is None:
                continue
            ka, kb = g.keys[ia], g.keys[ib]
            fa, fb = g.fingers[ka.finger], g.fingers[kb.finger]
            if ka.finger == kb.finger:
                if ia != ib:
                    sfb += p * (1.0 + Geometry.dist(ka, kb))
            elif fa.hand == fb.hand:
                if fb.column > fa.column:
                    roll += p * (1.0 if fb.column - fa.column == 1 else 0.6)
                else:
                    same_hand += p
                lateral += p * abs(ka.y - kb.y)

        fat = self.fatigue(self.loads(pos, stats.unigrams))
        w = self.w
        total = (
            w["travel"] * travel
            + w["effort"] * effort
            + w["sfb"] * sfb
            + w["same_hand"] * same_hand
            + w["roll_bonus"] * roll
            + w["lateral"] * lateral
            + w["fatigue"] * fat
        )
        return {
            "travel": travel,
            "effort": effort,
            "sfb": sfb,
            "same_hand": same_hand,
            "roll": roll,
            "lateral": lateral,
            "fatigue": fat,
            "total": total,
        }

    def total(self, pos: dict[str, int], stats) -> float:
        return self.breakdown(pos, stats)["total"]

    def finger_load_report(self, pos: dict[str, int], stats) -> list[tuple[str, float, float]]:
        loads = self.loads(pos, stats.unigrams)
        return sorted(
            ((f, loads[f], self.capacity[f]) for f in loads),
            key=lambda r: -(r[1] - r[2]),
        )
