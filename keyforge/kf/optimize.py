"""Search for a cheap assignment of characters to keys.

Simulated annealing over key swaps, then a greedy polish that keeps swapping
until no single swap helps any more.

The only reason this is fast enough in plain Python is that a swap touches two
keys, so instead of rescoring the whole layout we rescore just the bigrams that
involve the two characters being moved. Everything else is unchanged by
construction. `verify()` checks that shortcut against a full recompute.
"""

from __future__ import annotations

import math
import random

from .cost import CostModel


class Annealer:
    def __init__(self, model: CostModel, stats, charset: list[str], seed: int = 0):
        self.model = model
        self.stats = stats
        self.rng = random.Random(seed)
        geom = model.geom

        pinned = geom.pinned()
        self.chars = list(charset)
        for ch in pinned:
            if ch not in self.chars:
                self.chars.append(ch)
        self.cid = {ch: i for i, ch in enumerate(self.chars)}

        self.movable = [
            i for i, k in enumerate(geom.keys) if k.pin is None
        ]
        n_free_chars = len([c for c in self.chars if c not in pinned])
        if n_free_chars > len(self.movable):
            raise ValueError(
                f"{n_free_chars} characters do not fit on {len(self.movable)} free keys"
            )

        self.up = [stats.unigrams.get(ch, 0.0) for ch in self.chars]
        self.total_p = sum(self.up) or 1.0
        self.unit = model.unit
        self.pair = model.pair
        self.key_finger = model.key_finger

        # Bigrams resolved to integer character ids, and an adjacency list so a
        # swap can find every bigram it affects without scanning all of them.
        self.adj: list[list[tuple[int, int, float]]] = [[] for _ in self.chars]
        for (a, b), p in stats.bigrams.items():
            ia, ib = self.cid.get(a), self.cid.get(b)
            if ia is None or ib is None:
                continue
            self.adj[ia].append((ia, ib, p))
            if ib != ia:
                self.adj[ib].append((ia, ib, p))

        self.fixed = {self.cid[ch]: geom.index[kid] for ch, kid in pinned.items()}
        self.pos = [-1] * len(self.chars)
        self.slot = [-1] * len(geom.keys)
        self.load = {fid: 0.0 for fid in model.used}

    # -- state -------------------------------------------------------------

    def randomise(self) -> None:
        self.pos = [-1] * len(self.chars)
        self.slot = [-1] * len(self.model.geom.keys)
        for cid, key in self.fixed.items():
            self.pos[cid] = key
            self.slot[key] = cid
        free_chars = [c for c in range(len(self.chars)) if c not in self.fixed]
        free_keys = list(self.movable)
        self.rng.shuffle(free_keys)
        for cid, key in zip(free_chars, free_keys):
            self.pos[cid] = key
            self.slot[key] = cid
        self._recompute_loads()

    def seed_from(self, mapping: dict[str, str]) -> None:
        """Start from an existing layout (char -> key id) instead of noise."""
        geom = self.model.geom
        self.pos = [-1] * len(self.chars)
        self.slot = [-1] * len(geom.keys)
        for ch, kid in mapping.items():
            cid = self.cid.get(ch)
            if cid is None or kid not in geom.index:
                continue
            key = geom.index[kid]
            self.pos[cid] = key
            self.slot[key] = cid
        for cid, key in self.fixed.items():
            if self.pos[cid] != key:
                raise ValueError("seed layout conflicts with a pinned key")
        leftover = [c for c in range(len(self.chars)) if self.pos[c] < 0]
        empty = [k for k in self.movable if self.slot[k] < 0]
        self.rng.shuffle(empty)
        for cid, key in zip(leftover, empty):
            self.pos[cid] = key
            self.slot[key] = cid
        self._recompute_loads()

    def _recompute_loads(self) -> None:
        self.load = {fid: 0.0 for fid in self.model.used}
        for cid, key in enumerate(self.pos):
            if key >= 0:
                self.load[self.key_finger[key]] += self.up[cid]

    def mapping(self) -> dict[str, str]:
        geom = self.model.geom
        return {
            self.chars[cid]: geom.keys[key].id
            for cid, key in enumerate(self.pos)
            if key >= 0
        }

    # -- scoring -----------------------------------------------------------

    def _fterm(self, finger: str, raw_load: float) -> float:
        return self.model.fatigue_term(finger, raw_load / self.total_p)

    def cost(self) -> float:
        c = 0.0
        for cid, key in enumerate(self.pos):
            if key >= 0:
                c += self.up[cid] * self.unit[key]
        seen: set[tuple[int, int]] = set()
        for cid, key in enumerate(self.pos):
            for ia, ib, p in self.adj[cid]:
                if (ia, ib) in seen:
                    continue
                seen.add((ia, ib))
                ka, kb = self.pos[ia], self.pos[ib]
                if ka >= 0 and kb >= 0:
                    c += p * self.pair[ka][kb]
        c += self.model.w["fatigue"] * sum(
            self._fterm(f, l) for f, l in self.load.items()
        )
        return c

    def _involved(self, ca: int, cb: int) -> list[tuple[int, int, float]]:
        pairs = []
        seen: set[tuple[int, int]] = set()
        for c in (ca, cb):
            if c < 0:
                continue
            for ia, ib, p in self.adj[c]:
                if (ia, ib) in seen:
                    continue
                seen.add((ia, ib))
                pairs.append((ia, ib, p))
        return pairs

    def _bcost(self, pairs, ca: int, cb: int, ka: int, kb: int) -> float:
        """Cost of `pairs` assuming char ca sits on key ka and cb on key kb."""
        pos = self.pos
        s = 0.0
        for ia, ib, p in pairs:
            k1 = ka if ia == ca else (kb if ia == cb else pos[ia])
            k2 = ka if ib == ca else (kb if ib == cb else pos[ib])
            if k1 >= 0 and k2 >= 0:
                s += p * self.pair[k1][k2]
        return s

    def delta(self, ka: int, kb: int) -> float:
        """Change in total cost if the contents of keys ka and kb traded places."""
        ca, cb = self.slot[ka], self.slot[kb]
        if ca < 0 and cb < 0:
            return 0.0

        pa = self.up[ca] if ca >= 0 else 0.0
        pb = self.up[cb] if cb >= 0 else 0.0
        d = (pa * self.unit[kb] + pb * self.unit[ka]) - (
            pa * self.unit[ka] + pb * self.unit[kb]
        )

        pairs = self._involved(ca, cb)
        d += self._bcost(pairs, ca, cb, kb, ka) - self._bcost(pairs, ca, cb, ka, kb)

        fa, fb = self.key_finger[ka], self.key_finger[kb]
        if fa != fb:
            la, lb = self.load[fa], self.load[fb]
            before = self._fterm(fa, la) + self._fterm(fb, lb)
            after = self._fterm(fa, la - pa + pb) + self._fterm(fb, lb - pb + pa)
            d += self.model.w["fatigue"] * (after - before)
        return d

    def apply(self, ka: int, kb: int) -> None:
        ca, cb = self.slot[ka], self.slot[kb]
        self.slot[ka], self.slot[kb] = cb, ca
        if ca >= 0:
            self.pos[ca] = kb
        if cb >= 0:
            self.pos[cb] = ka
        fa, fb = self.key_finger[ka], self.key_finger[kb]
        if fa != fb:
            pa = self.up[ca] if ca >= 0 else 0.0
            pb = self.up[cb] if cb >= 0 else 0.0
            self.load[fa] += pb - pa
            self.load[fb] += pa - pb

    # -- search ------------------------------------------------------------

    def anneal(self, iterations: int, t_start: float, t_end: float) -> float:
        cost = self.cost()
        span = max(iterations - 1, 1)
        ratio = t_end / t_start
        for it in range(iterations):
            t = t_start * (ratio ** (it / span))
            ka = self.rng.choice(self.movable)
            kb = self.rng.choice(self.movable)
            if ka == kb:
                continue
            d = self.delta(ka, kb)
            if d <= 0 or self.rng.random() < math.exp(-d / t):
                self.apply(ka, kb)
                cost += d
        return cost

    def polish(self) -> float:
        """Greedy: keep taking any improving swap until there are none left."""
        improved = True
        gained = 0.0
        while improved:
            improved = False
            for i in range(len(self.movable)):
                for j in range(i + 1, len(self.movable)):
                    ka, kb = self.movable[i], self.movable[j]
                    d = self.delta(ka, kb)
                    if d < -1e-12:
                        self.apply(ka, kb)
                        gained += d
                        improved = True
        return gained

    def verify(self) -> float:
        """Largest disagreement between incremental and full scoring. ~0 expected."""
        pos = {self.chars[c]: k for c, k in enumerate(self.pos) if k >= 0}
        return abs(self.cost() - self.model.total(pos, self.stats))


def search(
    model: CostModel,
    stats,
    charset: list[str],
    restarts: int = 6,
    iterations: int = 60_000,
    seed: int = 0,
    start_from: dict[str, str] | None = None,
    on_restart=None,
) -> tuple[dict[str, str], float]:
    best_map: dict[str, str] | None = None
    best_cost = float("inf")

    for r in range(restarts):
        ann = Annealer(model, stats, charset, seed=seed + r)
        if start_from and r == 0:
            ann.seed_from(start_from)
        else:
            ann.randomise()
        base = ann.cost()
        ann.anneal(iterations, t_start=max(base, 1e-9) * 0.02, t_end=max(base, 1e-9) * 1e-5)
        ann.polish()
        c = ann.cost()
        if on_restart:
            on_restart(r, c, ann.verify())
        if c < best_cost:
            best_cost, best_map = c, ann.mapping()

    assert best_map is not None
    return best_map, best_cost
