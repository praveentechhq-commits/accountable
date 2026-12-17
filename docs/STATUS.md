The MVP has not been built yet.

- Plan: `docs/intent.md` was updated with the answers from the product owner's interview on 2026-12-17.
- Design: `docs/spec.md` written on 2026-12-17. The product owner accepted all 9 proposed answers to its concerns the same day, and the brand skill now lives in the repo at `.claude/skills/brand/SKILL.md`.
- Design: three mockups of the dashboard and pipeline made on 2026-12-17 in `docs/mockups/`, each an HTML file with a Playwright screenshot beside it: `a-ledger`, `b-midnight` and `c-workbench`. They share their sample figures and charts through `shared.js` and `shared.css`.
- Design: the product owner chose mockup B, Midnight, on 2026-12-17. It's recorded in `docs/spec.md` section 6, which now describes its layout.
- Build: `docs/plan.md` written on 2026-12-17. It lists the files that change, six phases of work (skeleton, backend, records, pipeline, dashboard, finish), the risks and the tests that prove each success criterion. No code yet.
- Build: after the product owner questioned the plan on 2026-12-17, four revisions were made:
  - Sample data loads at start-up only when the database file is new, so deleted records stay deleted. `docs/spec.md` section 2 was changed to match.
  - The pipeline doesn't reload while a move is in progress.
  - Search ignores case in a way that also works on Postgres.
  - Leftover servers on Windows were added to the risks.

  Next: a fresh session builds the MVP from `docs/plan.md`.
