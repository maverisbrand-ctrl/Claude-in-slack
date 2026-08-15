"""Command line front end.

    python -m kf score    --geometry G --layout L --corpus text.txt
    python -m kf optimize --geometry G --like L   --corpus de.txt:0.6 en.txt:0.4
    python -m kf compare  --geometry G --corpus C --layout A.json --layout B.json
"""

from __future__ import annotations

import argparse
import json
import sys

from . import corpus as corpus_mod
from .cost import DEFAULT_WEIGHTS, CostModel, load_weights
from .geometry import Geometry
from .optimize import search

COMPONENTS = ["travel", "effort", "sfb", "same_hand", "roll", "lateral", "fatigue"]


def read_layout(path: str) -> dict:
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def render(geom: Geometry, mapping: dict[str, str]) -> str:
    by_key = {kid: ch for ch, kid in mapping.items()}
    rows: dict[float, list] = {}
    for k in geom.keys:
        rows.setdefault(k.y, []).append(k)
    out = []
    for y in sorted(rows):
        cells = []
        for k in sorted(rows[y], key=lambda k: k.x):
            ch = by_key.get(k.id, "·")
            cells.append("␣" if ch == " " else ch)
        out.append(f"  y={y:<5g} " + " ".join(cells))
    return "\n".join(out)


def check_fits(mapping: dict[str, str], geom: Geometry, source: str) -> None:
    """A layout for another device would otherwise score suspiciously well,
    because every character on a missing key would silently cost nothing."""
    missing = sorted({kid for kid in mapping.values() if kid not in geom.index})
    if missing:
        raise SystemExit(
            f"error: {source} places characters on keys this geometry does not "
            f"have: {', '.join(missing[:10])}"
            + (f" (+{len(missing) - 10} more)" if len(missing) > 10 else "")
            + f"\n       geometry is {geom.name}"
        )


def report(model: CostModel, mapping: dict[str, str], stats, geom: Geometry) -> dict:
    pos = {ch: geom.index[kid] for ch, kid in mapping.items() if kid in geom.index}
    b = model.breakdown(pos, stats)
    w = model.w

    print(render(geom, mapping))
    print()
    print(f"  {'component':<12}{'raw':>10}{'weight':>9}{'weighted':>11}{'share':>8}")
    print("  " + "-" * 48)
    for name in COMPONENTS:
        weight = w["roll_bonus"] if name == "roll" else w[name]
        weighted = b[name] * weight
        share = weighted / b["total"] * 100 if b["total"] else 0.0
        print(f"  {name:<12}{b[name]:>10.4f}{weight:>9.2f}{weighted:>11.4f}{share:>7.1f}%")
    print("  " + "-" * 48)
    print(f"  {'TOTAL':<12}{'':>10}{'':>9}{b['total']:>11.4f}")
    print()

    print("  finger load vs. its share of total finger strength")
    for f, load, cap in model.finger_load_report(pos, stats):
        bar = "#" * int(round(load * 100))
        flag = "  <-- overloaded" if load > cap * 1.25 else ""
        print(f"    {f:<4} {load*100:5.1f}%  (fair {cap*100:4.1f}%) {bar}{flag}")
    print()

    sfbs = []
    for (a, b_), p in stats.bigrams.items():
        ia, ib = pos.get(a), pos.get(b_)
        if ia is None or ib is None or ia == ib:
            continue
        ka, kb = geom.keys[ia], geom.keys[ib]
        if ka.finger == kb.finger:
            sfbs.append((p * (1 + Geometry.dist(ka, kb)), a, b_, ka.finger))
    sfbs.sort(reverse=True)
    total_sfb = sum(s[0] for s in sfbs)
    print(f"  worst same-finger bigrams (total {total_sfb:.4f})")
    if not sfbs:
        print("    none")
    for cost, a, b_, f in sfbs[:8]:
        show = lambda c: "␣" if c == " " else c
        print(f"    {show(a)}{show(b_)}  {f}  {cost:.4f}")
    return b


def add_common(p):
    p.add_argument("--geometry", required=True)
    p.add_argument("--corpus", required=True, nargs="+",
                   help="text files, optionally path:weight to blend languages")
    p.add_argument("--weights", help="JSON file overriding any of the cost weights")


def charset_of(layout: dict) -> list[str]:
    return list(layout["map"].keys())


def build(args) -> tuple[Geometry, CostModel, list[str]]:
    geom = Geometry.load(args.geometry)
    weights = load_weights(getattr(args, "weights", None))
    return geom, CostModel(geom, weights)


def load_stats(args, charset: list[str]):
    stats = corpus_mod.load(args.corpus, set(charset))
    print(f"corpus: {stats.kept:,} characters kept, coverage {stats.coverage*100:.1f}%")
    if stats.top_dropped:
        drops = ", ".join(f"{repr(c)}x{n}" for c, n in stats.top_dropped)
        print(f"        not on this layout: {drops}")
    print()
    return stats


def cmd_score(args):
    geom, model = build(args)
    layout = read_layout(args.layout)
    check_fits(layout["map"], geom, args.layout)
    charset = charset_of(layout)
    stats = load_stats(args, charset)
    print(f"{layout.get('name', args.layout)}  on  {geom.name}")
    report(model, layout["map"], stats, geom)
    return 0


def cmd_compare(args):
    geom, model = build(args)
    layouts = [read_layout(p) for p in args.layout]
    for path, l in zip(args.layout, layouts):
        check_fits(l["map"], geom, path)
    charset = sorted({c for l in layouts for c in charset_of(l)})
    stats = load_stats(args, charset)
    rows = []
    for path, l in zip(args.layout, layouts):
        pos = {ch: geom.index[k] for ch, k in l["map"].items() if k in geom.index}
        rows.append((l.get("name", path), model.breakdown(pos, stats)))
    width = max(len(r[0]) for r in rows) + 2
    head = f"  {'layout':<{width}}" + "".join(f"{c:>10}" for c in COMPONENTS) + f"{'TOTAL':>11}"
    print(head)
    print("  " + "-" * (len(head) - 2))
    base = rows[0][1]["total"]
    for name, b in rows:
        line = f"  {name:<{width}}" + "".join(f"{b[c]:>10.4f}" for c in COMPONENTS)
        line += f"{b['total']:>11.4f}"
        if b is not base:
            line += f"   {(b['total']/base - 1) * 100:+6.1f}%"
        print(line)
    return 0


def cmd_optimize(args):
    geom, model = build(args)
    if args.like:
        seed_layout = read_layout(args.like)
        check_fits(seed_layout["map"], geom, args.like)
        charset = charset_of(seed_layout)
    else:
        seed_layout = None
        charset = list(dict.fromkeys(args.charset))
    # Pinned characters are part of the text even though the search never moves
    # them. Leaving them out would drop every bigram that touches a space.
    for ch in geom.pinned():
        if ch not in charset:
            charset.append(ch)
    stats = load_stats(args, charset)

    print(f"optimising {len(charset)} characters over {len(geom.keys)} keys "
          f"({args.restarts} restarts x {args.iterations:,} steps)")

    def progress(r, cost, err):
        note = f"   [delta check {err:.2e}]" if err > 1e-6 else ""
        print(f"  restart {r + 1}: {cost:.4f}{note}")

    mapping, cost = search(
        model, stats, charset,
        restarts=args.restarts,
        iterations=args.iterations,
        seed=args.seed,
        start_from=seed_layout["map"] if (seed_layout and args.start_from_like) else None,
        on_restart=progress,
    )
    print()
    print(f"best: {cost:.4f}")
    print()
    report(model, mapping, stats, geom)

    if seed_layout:
        base_pos = {c: geom.index[k] for c, k in seed_layout["map"].items() if k in geom.index}
        base = model.breakdown(base_pos, stats)["total"]
        print()
        print(f"  vs {seed_layout.get('name', args.like)}: "
              f"{cost:.4f} against {base:.4f}  ({(cost / base - 1) * 100:+.1f}%)")

    if args.out:
        doc = {
            "name": args.name or "optimised",
            "geometry": args.geometry,
            "weights": model.w,
            "map": mapping,
        }
        with open(args.out, "w", encoding="utf-8") as fh:
            json.dump(doc, fh, ensure_ascii=False, indent=2)
        print(f"\nwritten to {args.out}")
    return 0


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="kf", description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)

    s = sub.add_parser("score", help="score one layout")
    add_common(s)
    s.add_argument("--layout", required=True)
    s.set_defaults(fn=cmd_score)

    c = sub.add_parser("compare", help="score several layouts side by side")
    add_common(c)
    c.add_argument("--layout", required=True, action="append")
    c.set_defaults(fn=cmd_compare)

    o = sub.add_parser("optimize", help="search for a better layout")
    add_common(o)
    o.add_argument("--like", help="take the character set from this layout, and compare against it")
    o.add_argument("--charset", nargs="+", help="characters to place, if not using --like")
    o.add_argument("--start-from-like", action="store_true",
                   help="seed the first restart with --like instead of noise")
    o.add_argument("--restarts", type=int, default=6)
    o.add_argument("--iterations", type=int, default=60_000)
    o.add_argument("--seed", type=int, default=0)
    o.add_argument("--out")
    o.add_argument("--name")
    o.set_defaults(fn=cmd_optimize)

    w = sub.add_parser("weights", help="print the default weights as a starting file")
    w.set_defaults(fn=lambda a: (print(json.dumps(DEFAULT_WEIGHTS, indent=2)), 0)[1])

    args = ap.parse_args(argv)
    if args.cmd == "optimize" and not args.like and not args.charset:
        ap.error("optimize needs --like LAYOUT or --charset ...")
    try:
        return args.fn(args)
    except (ValueError, FileNotFoundError, KeyError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
