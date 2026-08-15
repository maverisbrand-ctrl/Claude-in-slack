"""Turn text into the only two statistics the cost model needs:
how often each character is typed, and how often each ordered pair is typed.

Several corpora can be blended by weight. Each one is normalised to
probabilities *before* blending, so a 5 MB English file and a 200 kB German
file mix at whatever ratio you asked for rather than at whatever ratio you
happen to have lying around.
"""

from __future__ import annotations

import unicodedata
from collections import Counter
from dataclasses import dataclass


@dataclass
class Stats:
    unigrams: dict[str, float]          # char -> probability
    bigrams: dict[tuple[str, str], float]  # (a, b) -> probability
    coverage: float                     # share of source characters kept
    kept: int
    dropped: int
    top_dropped: list[tuple[str, int]]


def parse_spec(spec: str) -> tuple[str, float]:
    """'de.txt:0.6' -> ('de.txt', 0.6). Bare paths get weight 1.0."""
    head, sep, tail = spec.rpartition(":")
    if sep and head:
        try:
            return head, float(tail)
        except ValueError:
            pass
    return spec, 1.0


def normalise(text: str, charset: set[str]) -> str:
    """Fold to what the layout can actually produce.

    Case is dropped because shift is a separate problem from key placement, and
    every run of whitespace collapses to a single space so that paragraph breaks
    do not invent bigrams that nobody types.
    """
    text = unicodedata.normalize("NFC", text.lower())
    out = []
    prev_space = False
    for ch in text:
        if ch.isspace():
            if not prev_space:
                out.append(" ")
                prev_space = True
            continue
        prev_space = False
        out.append(ch)
    return "".join(out)


def _count(text: str, charset: set[str]) -> tuple[Counter, Counter, int, int, Counter]:
    uni: Counter = Counter()
    bi: Counter = Counter()
    dropped: Counter = Counter()
    prev = None
    kept = 0
    for ch in text:
        if ch not in charset:
            dropped[ch] += 1
            prev = None  # do not bridge a bigram across a character we cannot type
            continue
        uni[ch] += 1
        kept += 1
        if prev is not None:
            bi[(prev, ch)] += 1
        prev = ch
    return uni, bi, kept, sum(dropped.values()), dropped


def load(specs: list[str], charset: set[str]) -> Stats:
    uni_mix: dict[str, float] = {}
    bi_mix: dict[tuple[str, str], float] = {}
    total_w = 0.0
    kept = dropped = 0
    dropped_detail: Counter = Counter()

    for spec in specs:
        path, weight = parse_spec(spec)
        with open(path, encoding="utf-8") as fh:
            text = normalise(fh.read(), charset)
        uni, bi, k, d, dd = _count(text, charset)
        kept += k
        dropped += d
        dropped_detail.update(dd)
        if not k:
            continue
        n_uni = sum(uni.values())
        n_bi = sum(bi.values()) or 1
        for ch, c in uni.items():
            uni_mix[ch] = uni_mix.get(ch, 0.0) + weight * c / n_uni
        for pair, c in bi.items():
            bi_mix[pair] = bi_mix.get(pair, 0.0) + weight * c / n_bi
        total_w += weight

    if total_w == 0:
        raise ValueError("no usable text in the given corpora")

    uni_mix = {k_: v / total_w for k_, v in uni_mix.items()}
    bi_mix = {k_: v / total_w for k_, v in bi_mix.items()}

    return Stats(
        unigrams=uni_mix,
        bigrams=bi_mix,
        coverage=kept / (kept + dropped) if kept + dropped else 0.0,
        kept=kept,
        dropped=dropped,
        top_dropped=dropped_detail.most_common(8),
    )
