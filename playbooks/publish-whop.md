# Playbook — PUBLISH TO WHOP

**Phase:** `publish` · **Reads:** book, messaging cloud,
`knowledge/06-whop-playbook.md` · **Writes:** sales page, publish bundle; live
URL → STATE. **Irreversible, outward-facing — respect `autonomy`.**

## Purpose

Get the offer in front of buyers: a Whop product with a sales page that converts,
fed by the audience's own words, and the free book wired to its CTA.

## Steps

1. **Set the offer.** Choose the tier from the launch decisions (price skews
   under $300 → low-ticket first; high power + urgency → add premium; low power →
   payment plans). Decide: is the book itself the product, the lead magnet, or
   both?
2. **Write the sales page** (`templates/sales-page.md`) with concise-writing
   rules: headline = the goal in the reader's words (pull from the WORDS quotes);
   subhead = Point A → Point B; bullets = pains in their words; "what's inside" =
   the framework parts; proof = real testimonials hitting trust triggers;
   objection handling = top hesitations; one unmistakable CTA.
3. **Assemble the bundle** in `output/<cycle>/`: `book.md` (+ exported PDF if the
   exporter is available), `sales-page.md`, `cover-brief.md`, price, tier.
4. **Branch on autonomy:**
   - `supervised` → **do not go live.** Open a PR / leave the bundle staged for
     human approval. Note in JOURNAL that it awaits sign-off.
   - `auto` → if `WHOP_API_KEY` is set, create/update the Whop product via the
     API, attach the PDF, set price + copy, publish, capture the live URL. If the
     key is missing or the API contract is unclear, fall back to `supervised`.
5. **Wire the funnel.** Ensure the book's CTA page points at the Whop checkout
   URL. Confirm the free lead magnet is genuinely valuable.
6. **Record.** `STATE.json.pointers.whop_product_url`,
   `totals.books_published += 1` (only when actually live), JOURNAL entry, commit.

## Output contract

- `sales-page.md` complete, all eight sections, audience language throughout.
- A publish bundle staged (supervised) or a live product URL recorded (auto).
- The free→paid path is connected end to end.

## Guardrails

- Never fabricate testimonials or proof.
- Never commit `WHOP_API_KEY` or any secret.
- Going live, price changes, and refunds are irreversible — honor `autonomy` and
  `CLAUDE.md` §10. When in doubt, stage and flag.
