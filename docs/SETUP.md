# Setup — Wiring the Autonomous Business

This system runs **inside Claude**, using connected MCP tools. There are no API
keys to paste and no external service to host. You connect channels as
**connectors**, set a schedule, and the agent works the loop on its own.

## 1. How it runs (the model)

- The brain is Claude, reading `CLAUDE.md` and the `loop/` state each session.
- **Whop** is a live MCP connection: the agent publishes products, sets prices,
  makes promo codes, posts to forums/chat, pushes notifications, and reads all
  sales metrics by calling Whop tools directly. No key handling.
- **Scheduling** is a Claude **routine** that wakes the agent on a cadence with a
  one-line prompt: *"Read CLAUDE.md and run one loop cycle."*
- **State** lives in this repo (`loop/`), committed every phase, so each wake-up
  continues where the last left off.

## 2. Connect the channels (connectors)

Connectors are enabled **per session or per routine** in Claude Code on the web —
the same way Whop and Notion are already connected here. For autonomous runs,
enable them **on the routine** so scheduled sessions have them too.

**Already connected:** Whop (publish + post + measure), Notion.

**To connect — the external traffic channel (recommended: X / Twitter).**
The freelancer audience lives on X, and the book's voice (short, recognition-style
lines) is native to it. Give the agent a "post a tweet" capability one of two
ways:

- **Easiest — Zapier MCP.** At `mcp.zapier.com`, create an MCP server, add the
  action **"X (Twitter): Create Tweet"** (optionally also a thread/LinkedIn/Gmail
  action), and copy the generated MCP URL. In Claude Code on the web, open the
  session/routine's **Connectors → Add custom connector**, paste the URL, and
  enable it on the routine. One connection can cover X, LinkedIn, and email.
- **Native connector.** If a first-party X (or LinkedIn) connector appears in your
  Claude connector directory, enable it on the routine instead.

Once it's connected, just tell me "the channel is connected" — I'll detect the new
tool, make a test post, and start driving traffic in the `distribute` phase.

> Connector traffic is routed through Anthropic's servers, so you don't need to
> touch network allowlists. Auth is handled by the connector — never commit tokens
> to this repo.

## 3. Choose autonomy and niche (`loop/STATE.json`)

- `autonomy`: `"auto"` (current) — the agent publishes and posts live, logging
  every outward action to `JOURNAL.md`. Set `"supervised"` to stage outward
  actions for your approval instead.
- `niche`: currently `freelancers-time-trap` (chosen by the system).
- `revenue_bar_usd`: revenue a cycle must clear before starting a second niche.

## 4. Set the schedule (a routine)

Create a Claude routine pointed at this repo with the prompt:

> Read CLAUDE.md, then run exactly one phase of the closed loop for the current
> phase in loop/STATE.json. Follow the matching playbook, respect the autonomy
> guardrail, commit your work, and stop.

A daily cadence is plenty. Enable the Whop and external connectors on the routine.

## Optional: GitHub Actions fallback

`.github/workflows/` contains a daily + weekly workflow that run the loop via
`anthropics/claude-code-action` with an `ANTHROPIC_API_KEY` secret. Use these
**only** if you'd rather schedule via GitHub than a Claude routine — note that the
Actions runner won't have the Whop/Notion/X MCP connectors unless you configure
them there, so the Claude-routine path above is the primary, recommended mode.

## Optional: the SessionStart briefing hook

A read-only hook at `.claude/hooks/session-start.sh` prints the current cycle,
phase, next move, and last journal entry at session start. It's **inert until you
opt in** by creating `.claude/settings.json` with this snippet (this repo does not
auto-install any hook):

```json
{
  "permissions": {
    "allow": [
      "Read", "Edit", "Write", "Glob", "Grep",
      "Bash(git status:*)", "Bash(git add:*)", "Bash(git commit:*)",
      "Bash(git push:*)", "Bash(git log:*)", "Bash(git diff:*)"
    ]
  },
  "hooks": {
    "SessionStart": [
      { "matcher": "*", "hooks": [
        { "type": "command", "command": ".claude/hooks/session-start.sh" }
      ] }
    ]
  }
}
```

## What "done" looks like for a cycle

`loop/STATE.json` advanced, a new `loop/metrics/metrics.csv` row, a lesson in
`loop/LEARNINGS.md`, a `JOURNAL.md` entry, posts copied to `output/<cycle>/posts.md`
when distributing — and a commit pushed, all without you touching anything.
