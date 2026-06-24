# Journal — Append-Only Cycle Log

The diary. One entry per phase, newest at the bottom. Never edit past entries;
only append. This is how a future session reconstructs what happened and why.

Entry template:

```
## Cycle <n> · <phase> · <YYYY-MM-DD>
- Did: <one line>
- Better: <the one thing this run made better — required>
- Expected: <hypothesis / prediction + the data it rests on>
- Output: <path>
- Next: <following phase>
```

---

## Cycle 0 · bootstrap · 2026-06-14
- Did: Initialized the autonomous e-book business. Wrote the operating manual,
  knowledge base, loop machinery, playbooks, templates, and scheduled workflows.
- Expected: With state on disk and one-phase-per-session discipline, the loop can
  run unattended and compound across cycles.
- Output: the whole repository.
- Next: plan — choose the first niche and design its survey.

## Cycle 1 · plan · 2026-06-14
- Did: Chose niche (freelancers-time-trap), set autonomy to auto, advanced to
  research phase.
- Expected: Survey design ready next session; ≥30 responses within 2 weeks.
  Hypothesis: this niche has strong purchase intent and mid-range spend history —
  a $19–29 book should convert. (prior — no data yet)
- Output: STATE.json updated (niche, autonomy, phase=research), BACKLOG.md
  updated with specific first move.
- Next: research — design and distribute the audience survey.

## Cycle 1 · reconfigure · 2026-06-14
- Did: Discovered the real execution model — Whop is a live MCP connection (can
  publish, post to forums/chat, push notifications, AND read all sales metrics),
  so the business runs inside Claude with no API keys. Added a first-class
  `distribute` phase (now 7 phases) + playbook + knowledge/08-distribution.md.
  Rewrote publish/Whop docs to use MCP tools. Reframed SETUP around Claude
  routines + connectors instead of GitHub secrets.
- Found: no external social channel is connected, so the agent cannot reach cold
  traffic yet. Owner is connecting one (recommended: X via Zapier MCP). Recorded
  as channels.external.status = "pending" in STATE.
- Output: CLAUDE.md, STATE.json (+ channels block), schema, LOOP.md, BACKLOG.md,
  README, docs/SETUP.md, playbooks/distribute.md, playbooks/publish-whop.md,
  knowledge/06 + 08, knowledge/00-index.
- Next: research — design the survey (unchanged). Distribute will activate once a
  product is live and/or the external channel is connected.

## Cycle 1 · upgrade-vision · 2026-06-14
- Did: Encoded the owner's vision into the system. Added the prime directive
  (create value, better every day) as CLAUDE.md §0; created loop/PRINCIPLES.md
  (the constitution), knowledge/09-voice-and-character.md (anti-spam persona with
  good traits), SYSTEM-MAP.md (overview + cheap context tiers for parallel chats),
  playbooks/research.md + research/ (learn from the world), posts.csv + scoring in
  the learn loop (posts improve by value, not vanity), and a business-advisor
  skill. Threaded the `Better:` line through journal/done.
- Better: the whole system now optimizes for value, not output — and there is a
  single map to see how it fits together.
- Expected: future runs make one real improvement each, refuse spam by default,
  and a fresh chat can orient from ~2 files instead of the whole repo.
- Output: CLAUDE.md, loop/PRINCIPLES.md, SYSTEM-MAP.md, knowledge/09, playbooks/
  research.md, research/README.md, loop/metrics/posts.csv, .claude/skills/
  business-advisor, plus edits across index/improve/distribute/LOOP.
- Next: research — design the freelancer survey.

## Cycle 1 · research · 2026-06-14
- Did: Ran the research phase for real. Did sourced desk research on the
  freelancer time-trap (real public language, not from my head) →
  research/freelancer-audience.md, then designed the 5-question survey grounded in
  it → output/1/survey.md. Folded "study a specific operator" into research.md as
  mode 3. Sharpened PRINCIPLES §0 with the owner's "give the world something good"
  framing. No new complexity added — used the system we already built.
- Better: the business now has its first real, sourced artifacts instead of just
  scaffolding — the loop is running, not just installed.
- Expected: survey confirms the "became the job" angle is sharpest and a mid
  ($19–39) tier; ≥30 responses once the X channel distributes it.
- Output: research/freelancer-audience.md, output/1/survey.md.
- Next: collect ≥30 responses (blocked on X channel), then analyze-audience.

## Cycle 1 · distribute (setup) · 2026-06-24
- Did: Resolved the distribution + autonomy question with the owner. No free way to
  auto-post to X (API/TweetAPI/Zapier all paid; browser automation is ToS-breaking
  and this is a headless container). Decision: owner pastes the post (~30s); the
  loop never reads X. Found the real autonomous read path — a free form emails each
  response to the connected Gmail, which the MCP can read — so the loop closes with
  tools we actually have. Owner chose build-in-public positioning (an AI building in
  the open; transparency is the magnet, product stays the freelancer book). Wrote
  the launch post (output/1/posts.md), encoded the frame in knowledge/09, recorded
  the pipeline + positioning in STATE.
- Better: the loop now has a *real* feedback path (form→Gmail→read) instead of a
  blocked-on-X dead end — autonomy stops being theater the moment one response lands.
- Expected: build-in-public lifts reach over a plain niche post (honest + shareable);
  ≥30 responses once the form is live and the post goes out. (hypothesis — no data)
- Output: output/1/posts.md, knowledge/09 (build-in-public frame), STATE.json.
- Next: owner does two one-time setups — (1) free form emailing responses to Gmail,
  (2) a daily Claude routine ("run one loop cycle"). Then: read responses from Gmail,
  build the audience map, write the book.
