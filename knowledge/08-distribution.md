# 08 — Distribution

A funnel book only earns when people see it. This is how the agent drives traffic
itself, through the channels it can actually reach. Production is upstream;
distribution is where revenue is won or lost.

## The two layers

1. **Whop-native (owned, always available via the Whop MCP).** Reaches people
   already in or near the company's Whop — warm, high-intent, low-friction.
   - **Forum posts** (`create_forum_posts`) — the main organic surface. Post the
     recognition hook + the product link.
   - **Chat broadcasts** (`create_messages` to channels from `list_chat_channels`)
     — direct, high open-rate.
   - **Notifications** (`create_notifications`) — a push to members; use sparingly
     so it stays a signal, not noise.
   - **Promo codes** (`create_promo_codes`) — a launch discount creates urgency
     and a measurable attribution handle.
2. **External (cold, only if a channel is connected).** Reaches new people who've
   never heard of you. This is where growth comes from. Requires a connected
   posting tool (e.g. X). Without one, the funnel can only recycle a warm
   audience — so connecting a channel is the single highest-leverage upgrade.

## Posts are tiny funnel books

The book's voice *is* the high-performing social voice. Reuse it:

- **One recognition per post.** Name a feeling the reader has never said out loud.
  Don't teach. The post that names beats the post that explains.
- **Short, broken lines.** Fragments. One line can be the whole post. White space
  is rhythm.
- **Negative-then-positive.** "You're not behind. You're measuring against the
  wrong clock." This is the most shareable shape there is.
- **Specific, not abstract.** "6am, laptop open, third coffee" beats "in the
  morning when you work."
- **End with one clear step.** The link to the book. No hard sell — the
  recognition does the selling; the link just gives somewhere to go.

## The hook is the whole game

On every channel, the first line decides everything. Write 3–5 hooks per launch,
each from a different sharp pain in the messaging cloud, and let the metrics pick
the winner. A hook that pulled is reusable infrastructure — promote it to a
lesson. (One real survey phrase as a headline tripled a creator's conversion;
the words were already there — they just had to be asked for and then *used*.)

## Cadence

- **At launch (the `distribute` phase):** one forum post + one notification or
  chat broadcast on Whop; the strongest 1–2 external hooks if a channel is
  connected.
- **Across the cycle (daily ticks):** drip the remaining external hook variants,
  one per tick, so the test runs clean and no channel gets spammed.
- **Never** post the same text to the same channel twice. Vary the hook.

## Attribution — so `measure` and `learn` work

Distribution is only useful if you can tell what worked. Make it measurable:

- Record every post verbatim in `output/<cycle>/posts.md` (channel, timestamp,
  hook).
- Prefer a **promo code per channel** (or per hook) so revenue traces back to a
  source.
- In `measure`, tie views/opt-ins to the posts that drove them. In `learn`,
  diagnose: which hook pulled, which channel converted, what to repeat.

## What the agent cannot do (be honest)

Without a connected external channel, the agent cannot reach cold traffic — full
stop. Don't pretend a Whop-only post reached the open market. If external reach is
the constraint on revenue, say so plainly in `learn` and flag that a channel needs
connecting. Naming the real bottleneck is worth more than a vanity post.
