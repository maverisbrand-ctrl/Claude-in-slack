# Playbook — DISTRIBUTE

**Phase:** `distribute` · **Reads:** messaging cloud, the live book + Whop URL,
`knowledge/08-distribution.md` · **Writes:** posts to channels + a copy of every
post into `output/<cycle>/posts.md`. **Outward-facing — log everything.**

## Purpose

Drive traffic to the live product. A book with no eyes on it sells nothing.
Distribution is the agent's job, not the owner's — you post, through the channels
you can actually reach.

## Channels you have

1. **Whop-native (always available via the Whop MCP):**
   - `create_forum_posts` — post to the company's forum(s). Find them with
     `list_forums`, then post the hook + link.
   - `create_messages` — broadcast to chat channels (`list_chat_channels` first).
   - `create_notifications` — push a notification to members.
   - `create_promo_codes` — make a launch discount to add urgency.
2. **External channel (if connected as a routine connector, e.g. X):**
   - Post the recognition-style hooks from the messaging cloud, each linking to
     the Whop product. Check the tool is available before calling it; if it isn't
     connected, skip external posting, do the Whop-native part, and note the gap
     in JOURNAL so the owner can connect it.

## Steps

1. **Confirm what's connected.** List Whop forums/chat channels. Check whether an
   external posting tool exists this session. Decide the channel mix from what's
   actually available — never assume.
2. **Write the posts** from the messaging cloud, in our character's voice
   (`knowledge/09-voice-and-character.md`): short, broken sentences; name a
   recognition; one idea per post; generous, specific, calm — never spammy.
   Generate 3–5 variants so you can test which hook lands. Each post ends with the
   Whop link (and a promo code if you made one). Run every post through the
   anti-spam line before it goes out: would it embarrass us to explain? Then don't.
3. **Post.** Whop-native first (forum + one notification or chat broadcast).
   Then the external channel if connected. Space external posts if the tool
   supports scheduling; otherwise post the strongest 1–2 now and keep the rest
   for the next tick.
4. **Record every post** verbatim in `output/<cycle>/posts.md` (channel,
   timestamp, hook) **and** add a row per hook to `loop/metrics/posts.csv` so each
   post's value can be scored later. This is what `measure` attributes traffic to
   and what `learn` mines for which hook genuinely helped (value, not vanity).
5. **Update STATE + JOURNAL**, commit.

## Output contract

- ≥1 Whop-native post made (forum/chat/notification) with the product link.
- External posts made if a channel is connected; otherwise an explicit
  "external channel not connected" note in JOURNAL.
- `output/<cycle>/posts.md` holds a copy of everything posted, tagged by channel
  and hook.

## Guardrails

- Posting is outward-facing. Honor `autonomy`: if `supervised`, write the posts to
  `posts.md` and stage them for approval instead of publishing.
- Never spam. One quality post per channel per tick beats ten. Don't post the same
  text to the same channel twice.
- Every hook must trace to a real audience phrase (messaging cloud), not an
  invented claim. No fabricated proof, no fake scarcity.
- Keep a verbatim copy of everything posted in `posts.md` (and JOURNAL) — outward
  actions must be auditable.

<!-- changelog: created cycle 1 — distribution made a first-class, agent-owned phase -->
