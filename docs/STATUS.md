The MVP is built and every check in `docs/plan.md`'s Proof section passes. It's waiting for the product owner to check it by eye and sign it off.

## Running it

Prerequisites: Node.js 24 or later, [uv](https://docs.astral.sh/uv/) and Google Chrome (the end-to-end tests use it). uv installs Python 3.12 itself.

| Command | What it does |
|---|---|
| `npm run setup` | Installs the frontend's packages and the backend's Python packages. |
| `npm run dev` | Starts the backend on port 8000 and the app on http://127.0.0.1:5173, which opens in the browser. The first start creates `data/accountable.db` with the sample data. Ctrl+C stops both. |
| `npm run seed` | Puts the sample data back, replacing everything in `data/accountable.db`. |
| `npm test` | Every test, one suite after another: backend (pytest, the slow speed tests included), frontend (Vitest), then end-to-end (Playwright in Chrome, on its own freshly seeded database). A failing suite doesn't stop the others, and the command fails if any test fails. About 2 minutes. |
| `npm run typecheck`, `uv run ruff check .` | Type check and lint. |

If a server is still running after the terminal closed, `npm run dev` says its port is in use. Find what holds it, then stop it by its id:
- Windows (PowerShell): `Get-NetTCPConnection -LocalPort 8000,5173 -State Listen | Select-Object LocalPort, OwningProcess`, then `taskkill /PID <id> /T /F`.
- Mac or Linux: `lsof -i :8000 -i :5173`, then `kill <id>`.

**Windows with Smart App Control.** Smart App Control blocks unsigned native files, so the build works around it (phase 1, below): the scripts call `uv run python -m ...`, SQLAlchemy comes from its pure-Python wheel, and Vite 7 uses Rollup's WebAssembly build. One step still needs doing by hand on a new machine: uv's `.venv` launcher is blocked too, so make the virtual environment with Python's own tool before `npm run setup`:
`uv python install 3.12`, then `& (uv python find 3.12) -m venv .venv`. Elsewhere, `npm run setup` is enough.

## History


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
- Build, phase 1 (skeleton), 2026-12-17: root `package.json` (npm workspace `frontend`) and `pyproject.toml`; the backend's core (`config`, `clock`, `db`, `tables`, `errors`, `main`, `GET /api/health`); the frontend shell (Midnight navigation bar, skip link, server-down message, confirmation messages, `lib/format.ts`); Vitest, pytest and Playwright set up. `npm run dev` was started and stopped three times, leaving ports 8000 and 5173 free each time. Changes the build needed on this Windows machine, where Smart App Control blocks unsigned native files:
  - Scripts call `uv run python -m uvicorn` and `uv run python -m pytest` instead of `uv run uvicorn` and `uv run pytest`: uv's small launcher `.exe` files are blocked. The same commands work on Mac and Linux.
  - SQLAlchemy is installed from its pure-Python wheel (`[tool.uv.sources]` in `pyproject.toml`), because its compiled extensions are blocked.
  - Vite 7 rather than 8, with Rollup replaced by its WebAssembly build (`overrides` in `package.json`), because Rollup's and Rolldown's native modules are blocked.
  - Dev dependency `httpx2` instead of `httpx`, which Starlette's test client now asks for.
- Build, phase 2 (backend), 2026-12-17: `schemas`, `listing`, `rules` (one `change_stage` for every stage change), `timeline`, and every route in spec section 5, plus `GET /api/organizations/industries` for the form's industry suggestions (spec 3). `POST /api/deals/{id}/move` replies with the whole pipeline, so the board can replace its copy. Sample data in `seed.py` (25 organizations, 80 contacts, 76 deals, about 300 activities); `bulk.py` fills a spare database to the spec 11 size. 134 backend tests pass; the slow speed tests (`uv run python -m pytest -m slow`) pass with the dashboard and pipeline at about 0.02 s on 1,000 deals.
- Build, phase 3 (records), 2026-12-17: the Organizations, Contacts and Deals lists (search, sort, pages and the contact status filter, all kept in the address so Back returns to them) and each record's page, with the add, edit and delete dialogs, the delete checks, and timelines where manual entries can be edited, deleted and marked done. Fixed on the way: optional text fields sent as `null` returned 500 (the length limit ran on `None`); a deleted record's page is no longer asked for again after it's gone. `@testing-library/jest-dom` is held at 6, whose types fit Vitest 4. Tests: pytest 136, Vitest 30 (including `DealForm` and `DataTable`), Playwright 28 (organizations, contacts, deals, activities and smoke, including sample rows and the server-down message).
- Build, phase 4 (pipeline), 2026-12-17: `lib/pipeline.ts` (moving a card in the cached copy, and the totals with the same rounding as the server) and the board in `pipeline/`. Mouse drags use dnd-kit and only start after 5px, so a click still opens the deal. The keyboard is the board's own (`keyboard.ts`): Space picks a card up and drops it, the arrow keys move it by position, Escape puts it back, and each step is read out. Each card also has a "Move to" menu, and each column has "Add deal". A move lands in the cached copy at once. The server's reply replaces the copy, but if moves overlap, the pipeline is fetched again only after the last reply. A refused move puts the card back and says why. Tests: Vitest 43, Playwright 38 (10 for the pipeline, also passing twice in a row).
- Build, phase 5 (dashboard), 2026-12-17: the dashboard from mockup B. It has the four tiles, revenue won and deals won by month (Recharts, with keyboard-reachable tooltips, round axis steps and labels on the highest and latest months only), the funnel (plain bars in stage colors with a tooltip on each), follow-ups with Done, and recent activity. Each chart has "Show table". `lib/chartData.ts` fills in empty months and works out the funnel widths. Also fixed: a pipeline card could bounce between two columns, and React stopped with "Maximum update depth exceeded", when the pointer crossed the gap between columns. dnd-kit's fallback picked the card the drag overlapped most. Now the last target stays until the pointer is over something. Tests: Vitest 48, Playwright 44 (6 for the dashboard; pipeline and dashboard also passed three times in a row).
- Build, phase 6 (finish and prove), 2026-12-17:
  - `accessibility.spec.ts`: axe finds no WCAG 2 AA problems on any page, form or delete dialog. The spec also checks visible focus, the focus trap in dialogs, adding and moving a deal with only the keyboard, and reduced motion. Two bugs it found are fixed. Pickers dropped letters typed quickly, because Downshift reports typing a step late. Dialogs opened from a button didn't give focus back to it when they closed.
  - Speed (spec 11), on a bulk database of 1,000 organizations, contacts and deals and 10,000 activities, in a production build: the API answers in about 20 ms; the pipeline loads in 0.55–0.7 s and the dashboard in 0.2–0.3 s; a keyboard step takes 35–70 ms; a dropped card shows in 0.24 s. To get there, cards are memoized and their menus are only mounted when first opened. dnd-kit's sensor options are now a constant, since a new object made every card redraw on every change. In the dev server, everything is a few times slower.
  - A pointer drag right after another one didn't start, because dnd-kit's drop animation left its overlay over the card. The drop animation is off; the card is already in place when it's dropped.
  - Compared with mockup B at 1440×900: the layout, colors and type match. The won-deals bars now leave the mockup's gaps. At 1280px nothing overlaps or scrolls sideways (the app's minimum width is 1200px, and the deals table's padding is a little tighter). Narrower windows scroll sideways.
  - Walkthrough in Google Chrome 158 with 20 screenshots in `docs/screenshots/`. It added an organization, a contact and a deal, logged a call with a follow-up, filtered and sorted the lists, and moved the deal by mouse, menu and keyboard. It marked the deal won, opened both delete dialogs, ticked the follow-up done on the dashboard and opened a missing page. The console stayed free of errors; the only entry was the expected 404 for the missing page. `npm run seed` then put the sample data back.
  - Final checks: pytest 136 (and 21 slow), Vitest 48, Playwright 50, ruff and the type check clean.
  - Still for the product owner: check the app by eye and sign it off (SC8), and confirm that Ctrl+C in the `npm run dev` terminal stops both servers. Tools can't send a real Ctrl+C. Stopping the command from outside on Windows left both servers running until they were stopped by id, as described above.
- `npm test` fixed, 2026-12-17: it stopped at the first failing suite and skipped the slow speed tests. It now runs all three suites with `concurrently --max-processes 1` and fails if any test fails; the slow tests are included. Checked by adding a deliberately failing test to each suite: all three ran, each reported its failure, and the command exited with 1. The temporary tests were then removed. AGENTS.md now has a Testing section. Result: pytest 157, Vitest 48, Playwright 50, all passing.
- Mockup check, 2026-12-17: the dashboard and pipeline were compared with mockup B at 1440×900, both by eye and by the computed styles of 56 matching elements in `docs/mockups/b-midnight.html` and the running app. Fixed:
  - The Pipeline link's icon is now the mockup's kanban icon.
  - Stage changes in timelines and recent activity now use the mockup's arrows.
  - The deals-won chart labels every other month, as the mockup does.
  - The dashboard's heading and date share a baseline, which moved the page up 5px.
  - The funnel's deal counts are in the body font, not the monospace one.
  - Panel headings sit 12px above their content, not 14px.
  - "Automatic" in recent activity has the mockup's leading dot.
  - The pipeline board ends 24px above the window's foot, not 36px.

  Kept on purpose: a column's card area has 3px of padding rather than the mockup's 2px, so a focused card's outline isn't clipped. The figures differ because the sample data does. Side-by-side screenshots: `docs/screenshots/mockup-b-vs-app-dashboard.png` and `mockup-b-vs-app-pipeline.png`. The earlier walkthrough screenshots still show the old Pipeline icon. `npm test`: pytest 157, Vitest 48, Playwright 50, all passing.
- Review, 2026-12-17: the `mvp` branch was reviewed against `main` with `docs/REVIEW.md` (bugs, security, and spec and plan). It found these, all fixed the same day (next entry):
  - **Important.** Editing a deal can lose the probability or close date the user typed (R5, R6). The form sends only the fields that changed from the saved deal, so if the stage changes and the typed probability matches the old one, it isn't sent and the server uses the new stage's usual probability. Example: a Qualified deal at 20% moved to Proposal with 20% typed back saves at 40%. The close date fails the same way (a Won deal closed Nov 30, moved to Lost with Nov 30 kept, saves today). `frontend/src/forms/DealForm.tsx`.
  - The backend doesn't check the `Host` header, so a malicious website using DNS rebinding could read and change the data through port 8000 while the app runs. Not proven to work against current Chrome. `backend/accountable/main.py`.
  - Ticking a follow-up done on the dashboard leaves the box ticked if the save fails, though the follow-up stays on the list. `frontend/src/dashboard/FollowUps.tsx`.
  - Not in the spec: Enter also drops a picked-up pipeline card. Spec 6.8 and the plan say only Space drops it. `frontend/src/pipeline/Board.tsx`.
  - Not in the plan: timelines decide "overdue" with the browser's clock and ignore the server's `overdue` flag, and the deal form fills in "today" from the browser. The plan says the server decides anything that depends on today's date. `frontend/src/components/Timeline.tsx`, `frontend/src/forms/DealForm.tsx`.
  - Nit: if the delete check fails to load, the delete dialog shows a plain Delete button with no word on what's linked. The server still refuses a blocked delete. `frontend/src/components/DeleteDialog.tsx`.
  - Nit: `bulk.py` fills the real database if `ACCOUNTABLE_DB` points at `data/accountable.db`. `backend/accountable/bulk.py`.
- Review fixes, 2026-12-17: every finding above is fixed, each with a test.
  - The deal form sends its probability and close date whenever the stage changes (`DealForm.test.tsx`).
  - The backend only answers requests addressed to `127.0.0.1` or `localhost`, using Starlette's `TrustedHostMiddleware`; any other `Host` gets a 400 (`test_startup.py`).
  - A follow-up's box on the dashboard stays ticked only while it's being saved. If the save fails, it's unticked and a message says why (`FollowUps.test.tsx`).
  - Only Space drops a picked-up pipeline card. Enter does nothing until it's dropped (`pipeline.spec.ts`).
  - New route `GET /api/today` returns the server's date. It isn't in spec section 5's list of routes, so it's recorded here, as the industries route was. The `useToday()` hook gives it to the timelines and the deal form, which no longer read the browser's clock. The pipeline's Add deal passes the pipeline's own `today`. Timelines and dashboard follow-ups also show the server's `overdue` flag (`Timeline.test.tsx`, `test_startup.py`).
  - The delete dialog says "Couldn't check what's linked to it" and offers only Close when the delete check fails (`DeleteDialog.test.tsx`).
  - `bulk.py` refuses to run when `ACCOUNTABLE_DB` points at `data/accountable.db` (`test_startup.py`).

  `npm test`: pytest 160 (slow tests included), Vitest 53, Playwright 50, all passing. ruff and the type check are clean.
- Second review, 2026-12-17: the review fixes above were reviewed with `docs/REVIEW.md`. Nothing Important. It found these:
  - The follow-up fix was incomplete. Every checkbox shares one save, and TanStack Query 5 runs the handlers passed to `mutate()` only for the latest call. If A is ticked, then B before A's save returns, and A's save fails, A stays ticked and disabled with no message. `frontend/src/dashboard/FollowUps.tsx`.
  - The new `bulk.py` test points `ACCOUNTABLE_DB` at the real `data/accountable.db` and relies on the guard. If the guard broke, the test would drop and refill the real data (spec 12: the tests never touch that file). `backend/tests/test_startup.py`.
  - Nit: `testserver`, the name the backend tests use, is an allowed host in the running app too. `backend/accountable/main.py`.
  - Nit: the server's `overdue` flag can turn the overdue look on but not off, so two things decide it. `frontend/src/components/Badges.tsx`.
  - Nit: when the delete check fails, the dialog keeps its "Delete …?" title and "This can't be undone." above the error. `frontend/src/components/DeleteDialog.tsx`.
- Second review fixes, 2026-12-17: all five are fixed.
  - Each follow-up tick awaits its own save (`mutateAsync`), so a failure always unticks its box and says why, even after another box was ticked. A new test ticks two and fails the first. It failed on the previous code and passes now (`FollowUps.test.tsx`).
  - The `bulk.py` test points both `config.DEFAULT_DB` and `ACCOUNTABLE_DB` at a temporary file, so a broken guard can't touch the real database (`test_startup.py`).
  - `testserver` is no longer an allowed host. The backend tests' client uses `http://127.0.0.1` instead, and a request for `testserver` now gets a 400 (`conftest.py`, `test_startup.py`).
  - The due badge no longer takes the `overdue` flag. This replaces the previous entry's use of it. The server's date, from the dashboard or `GET /api/today`, now decides on its own.
  - When the delete check fails, the dialog's title is "… can't be deleted right now", with no "This can't be undone." (`DeleteDialog.test.tsx`).

  `npm test`: pytest 160 (slow tests included), Vitest 54, Playwright 50, all passing. ruff and the type check are clean.
- Third review, 2026-12-17: the second review's fixes were reviewed with `docs/REVIEW.md`. No bugs, security problems or spec gaps. Two nits:
  - `frontend/src/api/types.ts` still declares `overdue` on timeline entries and follow-ups, though no screen reads it now.
  - On the dashboard, a follow-up's checkbox is disabled while it saves, so keyboard focus leaves it and doesn't come back if the save fails. `frontend/src/dashboard/FollowUps.tsx`.
- Third review fixes, 2026-12-17:
  - `overdue` stays in `frontend/src/api/types.ts`, now with a comment. The types must match the server's replies (plan section 1), and the plan has timeline entries and follow-ups carry the flag, so removing it would break that. The comment says the screens work overdue out from the server's today instead.
  - A follow-up's checkbox is marked `aria-disabled` while it saves, rather than `disabled`, and ignores presses meanwhile. Keyboard focus stays on it, so after a failed save the box is unticked and still focused. jsdom doesn't take focus off disabled elements, so the check is a new end-to-end test in Chrome (`dashboard.spec.ts`). It failed with the old `disabled` box and passes now. `FollowUps.test.tsx` also checks the busy state.

  `npm test`: pytest 160 (slow tests included), Vitest 54, Playwright 51, all passing. ruff and the type check are clean.
