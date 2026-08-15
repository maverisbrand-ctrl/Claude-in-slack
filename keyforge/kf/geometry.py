"""Physical description of a keyboard.

Everything downstream reads the device from here, so supporting a new piece of
hardware means writing a new JSON file — never touching the optimiser.

A geometry answers three questions:
  - where is each key, in key-spacing units (x, y)
  - which finger owns it, and where does that finger rest
  - how awkward is the key beyond what its position already says
"""

from __future__ import annotations

import json
import math
from dataclasses import dataclass


@dataclass(frozen=True)
class Finger:
    id: str
    hand: str       # "L" or "R"
    strength: float  # relative capacity; index ~1.0, pinky ~0.5
    column: int      # 0 = pinky .. 3 = index, 4 = thumb. Used for roll direction.


@dataclass(frozen=True)
class Key:
    id: str
    x: float
    y: float
    finger: str
    home: bool = False
    awkward: float = 1.0   # multiplier for discomfort position alone misses
    pin: str | None = None  # character locked to this key, e.g. " "


class Geometry:
    def __init__(self, name: str, fingers: dict[str, Finger], keys: list[Key]):
        self.name = name
        self.fingers = fingers
        self.keys = keys
        self.index = {k.id: i for i, k in enumerate(keys)}

        if len(self.index) != len(keys):
            raise ValueError("duplicate key ids in geometry")

        unknown = {k.finger for k in keys} - set(fingers)
        if unknown:
            raise ValueError(f"keys reference undeclared fingers: {sorted(unknown)}")

        self.home: dict[str, Key] = {}
        for k in keys:
            if k.home:
                if k.finger in self.home:
                    raise ValueError(f"finger {k.finger} has more than one home key")
                self.home[k.finger] = k
        no_home = sorted({k.finger for k in keys} - set(self.home))
        if no_home:
            raise ValueError(f"fingers without a home key: {no_home}")

        # Precomputed per key, since the optimiser hits these constantly.
        self.d_home = [self.dist(k, self.home[k.finger]) for k in keys]
        self.effort = [k.awkward / fingers[k.finger].strength for k in keys]

    @staticmethod
    def dist(a: Key, b: Key) -> float:
        return math.hypot(a.x - b.x, a.y - b.y)

    def pinned(self) -> dict[str, str]:
        """char -> key id, for keys whose assignment is fixed."""
        return {k.pin: k.id for k in self.keys if k.pin is not None}

    @classmethod
    def load(cls, path: str) -> "Geometry":
        with open(path, encoding="utf-8") as fh:
            raw = json.load(fh)
        fingers = {
            fid: Finger(id=fid, **spec) for fid, spec in raw["fingers"].items()
        }
        keys = [Key(**spec) for spec in raw["keys"]]
        return cls(raw.get("name", path), fingers, keys)
