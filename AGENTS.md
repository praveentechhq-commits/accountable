# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far
Update `docs/STATUS.md` when you finish a piece of work

## Testing

Run `npm test` before you call any change done. It runs every test, one suite after another, and exits with an error if any test fails:

- backend: pytest, including the slow speed tests (`npm run test:backend`)
- frontend: Vitest (`npm run test:frontend`)
- end-to-end: Playwright in Google Chrome, against its own freshly seeded database on ports 8100 and 5180, so it can run while `npm run dev` is up (`npm run test:e2e`)

A failing suite doesn't stop the others, so one run shows every failure. Fix failures until `npm test` passes; don't skip or delete a test to make it pass.