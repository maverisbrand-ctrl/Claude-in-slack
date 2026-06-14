# 06 — Whop Playbook

How the offer lives and sells on [Whop](https://whop.com). Whop is a marketplace
and storefront for digital products, memberships, and communities. For this
business it is where the funnel book is delivered and where the paid offer behind
it is sold.

## The funnel shape

```
   Survey / lead magnet  ──▶  Free funnel book (PDF)  ──▶  Paid offer on Whop
   (capture + research)        (delivers the recognition)   (the actual revenue)
```

The free book is the front of the funnel — it produces the recognition and earns
trust. The Whop product is where trust converts to revenue. The book's CTA page
points at the Whop checkout.

## What you can sell on Whop

- **The book itself** as a low-ticket digital product ($0–29) — fast to deliver,
  high volume, doubles as the lead magnet.
- **A paid upgrade** the book's trap section opens the door to — a deeper guide,
  a bundle, a workbook ($29–199).
- **A membership / community** for recurring revenue if the niche supports it.

Let the audience data choose the tier (see `02-audience-analysis.md` →
purchasing power, and `03-survey-design.md` → the HOW MUCH block). Past spending
beats stated budget every time.

## The Whop product page = a sales page

Treat the Whop listing as a sales page, written with the concise-writing rules:

1. **Headline** — the goal, in the reader's own words (pull it from the WORDS
   block of the survey). One open survey answer can become the headline that
   triples conversion.
2. **Subhead** — the transformation promise in plain language (Point A → Point B).
3. **Bullets** — the pains, in their words. Goal in the headline; pain in the
   bullets.
4. **What's inside** — the framework's named parts (the map the reader carries).
5. **Proof** — case studies / testimonials addressing the trust triggers the
   survey surfaced.
6. **Objection handling** — answer the top purchase hesitations directly.
7. **The offer** — price, tier, payment plan if purchasing power is low, premium
   tier if it's high and urgency is strong.
8. **CTA** — one clear action. Don't bury it.

## Pricing logic

- **Skews under $300** in HOW MUCH → low-ticket digital first; don't launch
  premium yet.
- **High power + strong urgency** → add a premium tier.
- **Low power** → lower entry price + payment plans + tiered options.
- Anchor on **past behavior** ("what they already paid in 12 months"), not stated
  intent.

## Publishing (the `publish` phase)

The agent runs `playbooks/publish-whop.md`. Two modes, set by `autonomy` in
`STATE.json`:

- **`supervised`** — produce the publish-ready bundle (PDF, sales-page copy,
  price, cover) and stage it; open a PR or leave it in `output/` for human
  approval. **Do not go live.**
- **`auto`** — if `WHOP_API_KEY` is present in the environment, create/update the
  product via the Whop API, attach the PDF, set price and copy, publish, and
  record the live URL in `STATE.json`. Always log the action in `JOURNAL.md`.

> Whop exposes a developer API (REST/GraphQL) for managing products, checkout
> links, and members. Read the key from `WHOP_API_KEY`; never commit it. When the
> API contract is uncertain, fall back to producing the bundle and flag for human
> publishing rather than guessing at endpoints.

## What to measure after publishing

Feed these into `loop/metrics/metrics.csv` during the `measure` phase:

- **Views** of the Whop product page.
- **Opt-ins / downloads** of the free book.
- **Conversion rate** free → paid.
- **Revenue** for the cycle.
- **Refund / churn** signal if any.

Tie each number back to a decision: low opt-ins → the cover or headline (the
promise) is wrong; high opt-ins but low conversion → the book→offer bridge (the
trap and CTA) is weak; high conversion but low volume → top-of-funnel reach is
the constraint. Each diagnosis becomes a lesson in the `learn` phase.

## Guardrails specific to Whop

- Going live, changing a price, and issuing refunds are **irreversible,
  outward-facing actions** — honor the `autonomy` setting and §10 of `CLAUDE.md`.
- Never fabricate testimonials or proof. Use only real customer language.
- Keep the free book genuinely valuable. A weak lead magnet poisons the whole
  funnel and every downstream metric.
