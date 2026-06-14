# SYSTEM MAP — How everything fits together

One page to see the whole machine. Read this when you (or a fresh chat) want the
shape of the system without reading every file.

## The machine

```mermaid
flowchart TD
    PD["★ PRIME DIRECTIVE: create value, get better every day"]:::soul

    subgraph LOOP["The closed loop — one phase per run"]
      direction LR
      P1[1 plan] --> P2[2 research] --> P3[3 produce] --> P4[4 publish] --> P5[5 distribute] --> P6[6 measure] --> P7[7 learn]
      P7 -. next cycle .-> P1
    end

    subgraph MEM["Memory (state on disk)"]
      STATE[(STATE.json<br/>where we are)]
      BACK[BACKLOG.md<br/>next move]
      JOUR[JOURNAL.md<br/>what happened]
      LEARN[LEARNINGS.md<br/>tactics]
      PRIN[PRINCIPLES.md<br/>values]
      METR[(metrics/*.csv<br/>the numbers)]
    end

    subgraph CRAFT["knowledge/ — the craft"]
      K1[01 funnel book]
      K2[02 audience]
      K3[03 survey]
      K4[04 prompting]
      K5[05 concise writing]
      K6[06 whop]
      K7[07 self-improvement]
      K8[08 distribution]
      K9[09 voice & character]
    end

    subgraph CH["Channels (MCP)"]
      WHOP[Whop: publish + post + measure]
      EXT[External: X / email — pending]
    end

    PD --> LOOP
    PRIN --> LOOP
    LOOP <--> MEM
    LOOP -. reads .-> CRAFT
    P4 --> WHOP
    P5 --> WHOP
    P5 --> EXT
    P6 <-- numbers --- WHOP
    P7 -- writes lessons --> LEARN
    P7 -- promotes --> PRIN
    RESEARCH["playbooks/research.md<br/>learn from the world"] -- folds craft in --> CRAFT

    classDef soul fill:#1f2937,color:#fff,font-weight:bold;
```

## The flow in one sentence

The **prime directive** (create value, get better daily) drives a **7-phase loop**
that reads the **craft** in `knowledge/`, acts through **channels** (Whop, soon X),
records everything in **memory** on disk, and on every pass makes one thing better
— with **research** pulling the world's best knowledge in to speed that up.

## Context tiers — how a fresh chat gets oriented cheaply

You asked: if I open several chats on this folder, must each one read everything
first? No. Context is layered so a new session reads only what its task needs:

- **Tier 0 — orient (tiny, ~2 files).** Read `loop/STATE.json` (where we are) and
  this map's "machine" diagram. Now you know the current phase and the next move.
  This is enough to *understand* the system.
- **Tier 1 — execute one phase (~2 files).** Read `CLAUDE.md` (the rules) and the
  one playbook for the current phase. Now you can *do* the work. You do **not**
  read all of `knowledge/` to run a phase.
- **Tier 2 — deep work (on demand).** Pull the specific `knowledge/` file the task
  calls for, and `LEARNINGS.md` / `PRINCIPLES.md` for judgment calls.

So: ~2 small files to understand, ~4 to execute. Not the whole repo. That's the
cheap-bootstrap you wanted.

> **Parallel chats, one warning.** Two sessions editing the same files will
> collide in git. If you run more than one at once, give each a different phase or
> a different file area, commit often, and let one finish before another touches
> the same files. For truly parallel work, use separate branches or git worktrees.

## Where each file lives

| Layer | Files |
|-------|-------|
| Soul | `loop/PRINCIPLES.md`, prime directive in `CLAUDE.md` §1 |
| Rules | `CLAUDE.md` |
| Loop spec | `loop/LOOP.md` |
| State (memory) | `loop/STATE.json`, `BACKLOG.md`, `JOURNAL.md`, `LEARNINGS.md`, `metrics/` |
| Craft | `knowledge/00…09` |
| Procedures | `playbooks/*.md` |
| Scaffolds | `templates/*.md` |
| Output per cycle | `output/<cycle>/` |
| Setup & this map | `docs/SETUP.md`, `SYSTEM-MAP.md` |

Keep this map current. When the system changes shape, update the diagram — an
overview that's out of date is worse than none.
