# 04 — Prompt Engineering

How to direct Claude — yourself, and any sub-agent you spawn — so the output is
reliable, high-quality, and checkable. This is a cross-cutting skill: you use it
every time you delegate a task or structure your own thinking.

## The core idea

A model is a function from *instructions* to *output*. Vague instructions have
many valid outputs, most of which you don't want. Your job is to constrain the
space until almost the only output left is the one you need. Specificity is not
politeness — it's control.

> Weak: "Write a good survey."
> Strong: "Write 4 closed questions, max 4 options each, no overlap, under 6
> words per option, ordered easy-to-hard, plus one open question last."

## The six-part prompt

Build every non-trivial prompt from these parts. Drop the ones a given task
doesn't need, but consider each.

1. **Role.** Who is the agent and to what standard? "You are a direct-response
   copywriter who cuts every word that doesn't sell." A role sets a thousand
   implicit defaults at once.
2. **Context.** The minimum facts the task needs — pulled from `STATE.json`, the
   audience map, the relevant `knowledge/` file. Give what the task requires, not
   the whole repo. Too much context buries the signal.
3. **Task.** One objective, phrased as an action verb: "Write…", "Analyze…",
   "Extract…", "Rank…". One task per prompt. If you have three, send three.
4. **Constraints.** Length, tone, format, and explicit *don'ts*. "Under 450
   words. No jargon. No em-dash lists. Don't summarize the book."
5. **Output contract.** The exact shape of the deliverable — file path, section
   headings, word count, JSON keys. A checkable contract turns "looks fine" into
   "passes / fails."
6. **Examples.** When quality matters, show one good and one bad. Models match an
   example far more reliably than they obey an adjective. One labeled pair beats a
   paragraph of description.

## Techniques that reliably help

- **Show, don't tell.** Replace "be concise" with a 3-line example of the density
  you want. Replace "be specific" with "6am, not 'in the morning.'"
- **Ask for structure when you'll parse it.** If a later step reads the output,
  demand JSON / a table / fixed headings. Don't free-form data you intend to
  process.
- **Let it think before it answers** on hard judgment calls. "First list the
  candidate recognitions, then pick the sharpest and say why." Reasoning before
  the verdict beats a verdict pulled from nowhere.
- **Decompose.** A book is not one prompt. It's: find the recognition → name the
  framework → draft each diagnosis → draft each practice → layer recognitions →
  close. Each step's output is the next step's input. Small prompts are easier to
  get right and easier to debug.
- **Give a persona and an audience.** "Write to one tired 34-year-old freelancer,
  not to a market." Output quality tracks the clarity of who it's for.
- **State the failure modes.** Telling the model what *not* to do ("don't teach,
  don't list, don't hedge") removes the most common bad outputs directly.
- **Prefer positive instructions.** "Use short sentences" lands better than "avoid
  long sentences," but pair both when a failure mode is stubborn.

## Self-prompting (when there's no sub-agent)

Even working alone, structure the task the same way before you start: name the
role you're in, gather only the context you need, state the one output and its
contract, then produce. This is why every playbook in this repo opens with
*inputs → output → steps* — it's a pre-built prompt for the phase.

## Iterating a prompt

When output disappoints, don't just rewrite the request — **diagnose which part
failed:**

- Wrong *kind* of thing → fix the **output contract** (show the exact shape).
- Right shape, wrong *quality* → add an **example** of good and bad.
- Right quality, wrong *facts* → fix the **context** you supplied.
- Rambling or off-tone → tighten **constraints** (length, tone, don'ts).
- Inconsistent across runs → make the contract more **rigid** and ask for
  structured output.

Log prompts that worked unusually well or badly as lessons in
`loop/LEARNINGS.md` — a sharp prompt is reusable infrastructure.

## Anti-patterns

- **Kitchen-sink context.** Pasting everything "just in case." It dilutes the
  task and wastes the budget.
- **Many tasks, one prompt.** "Write the survey, analyze it, and draft the book."
  Each step needs the previous step's verified output.
- **Adjective soup.** "Write a compelling, engaging, powerful, world-class hook."
  Adjectives don't constrain; examples do.
- **No contract.** Asking for "a plan" and getting prose you can't act on. Always
  say what the deliverable *is.*
- **Trusting one shot on judgment.** For anything that picks or ranks, ask for the
  reasoning first, then the choice.

> The quality of the business is the quality of its prompts. A better prompt,
> promoted into a playbook, makes every future cycle better automatically — that
> is the cheapest compounding you have.
