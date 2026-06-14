# Setup — Wiring the Autonomous Business

This system is designed to run unattended. To get there, give it credentials, a
niche, and a schedule. Three steps.

## 1. Secrets

Add these as repository secrets (Settings → Secrets and variables → Actions):

| Secret | Required | Purpose |
|--------|----------|---------|
| `ANTHROPIC_API_KEY` | Yes | Lets the scheduled workflows run Claude. |
| `WHOP_API_KEY` | For `auto` publishing | Lets the agent create/update Whop products and read sales metrics. Without it, publishing stays in `supervised` (staged for approval). |

Never commit these. The agent reads them from the environment only.

## 2. Choose autonomy and niche

Edit `loop/STATE.json`:

- `autonomy`: start on `"supervised"` — the agent stages every real-world action
  (publishing, pricing) for your approval instead of going live. Flip to
  `"auto"` once you trust the loop and `WHOP_API_KEY` is set.
- `niche`: leave `null` to let the agent's first `plan` phase choose one, or set
  it yourself.
- `revenue_bar_usd`: the revenue a single cycle must clear before the system is
  allowed to start a second niche.

## 3. Schedules

Two workflows in `.github/workflows/` drive the loop unattended:

- `daily-loop.yml` — once a day, advances the current phase by one move.
- `weekly-improve.yml` — once a week, runs the self-improvement deep-pass:
  prunes learnings, refactors weak playbooks, reconciles state.

Both also accept a manual `workflow_dispatch` trigger so you can run a cycle on
demand from the Actions tab. Adjust the cron lines to your timezone/cadence.

> **Note on the Claude Code action.** The workflows invoke
> `anthropics/claude-code-action`. Pin it to a version your org allows and grant
> `contents: write` so the agent can commit its artifacts and state back to the
> repo. If your environment runs Claude Code differently (e.g. Claude Code on the
> web triggers), point that runner at the same prompt: *"Read CLAUDE.md and run
> one loop cycle."*

## Optional: the SessionStart briefing hook

A read-only hook script ships at `.claude/hooks/session-start.sh`. It prints the
current cycle, phase, next backlog move, and last journal entry at the start of
each session so every run — human or scheduled — starts oriented. It is **inert
until you opt in.** To enable it, create `.claude/settings.json` yourself with
the snippet below (this repo deliberately does **not** auto-install a settings
file or any auto-running hook):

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

Review it before enabling — a SessionStart hook runs automatically on every
session, and the allowlist reduces permission prompts for git operations.

## Running it by hand

In Claude Code (web, desktop, CLI, or IDE), open this repo and say:

> Run one loop cycle.

The agent reads `CLAUDE.md`, checks `loop/STATE.json` + `loop/BACKLOG.md`, runs
the playbook for the current phase, commits the result, and stops.

## What "done" looks like for a cycle

`loop/STATE.json` advanced, a new `loop/metrics/metrics.csv` row, a lesson in
`loop/LEARNINGS.md`, a `JOURNAL.md` entry, and a commit pushed — all without you
touching anything.
