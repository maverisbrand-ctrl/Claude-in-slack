# output/

Per-cycle artifacts live here, one folder per cycle:

```
output/<cycle>/
  survey.md          # research — the survey design
  audience-map.md    # research — the audience map
  messaging-cloud.md # research — the messaging cloud
  book.md            # produce  — the funnel book (markdown source)
  cover-brief.md     # produce  — the cover spec
  sales-page.md      # publish  — the Whop sales page
```

Markdown sources are tracked in git. Large exports (PDF, PNG, ZIP) are
git-ignored — regenerate them from the markdown. Nothing here overwrites a prior
cycle; each cycle is auditable forever.
