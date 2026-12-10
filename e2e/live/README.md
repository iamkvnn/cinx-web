# Live end-to-end suite

A real browser against the real local stack with seeded data (plan: `claude-dev/2026-11-02-e2e-suite/plan.md`).
`ui:check` (fixtures, layout) lives in `e2e/ui-check.spec.ts` and never runs here.

```bash
pnpm e2e:live                     # web + admin projects
pnpm e2e:film                     # F1–F9 with video, stitched into claude-dev/2026-11-02-e2e-suite/recordings/
npx playwright test -c playwright.live.config.ts e2e/live/<file>.spec.ts   # one file
```

The stack must be up: web 5176, admin 5175, gateway 9095, Keycloak 8180 (`global-setup.ts` checks them). Two runs at
once need their own output folder (`E2E_OUT=<name>`), or each wipes the other's traces. Results per case live in
`e2e/COVERAGE.md`; a reseed (`python3 scripts/seed/seed.py run` in cinx) restores the seeded rows the suite uses up.

## Rules

- **Own your range.** `accounts("<range>")` returns only your learners and instructors; never sign in as another range's
  account. The platform admin is shared: sign in through `signIn(..., { app: "admin" })`, which takes OTP turns.
- **Create your own data.** Name everything with `unique("...")`; never assume a clean database or a row another test
  made. Admin actions (lock, publish, delete) only touch rows your test created.
- **Assert outcomes, not rendering.** What a user sees as the result of the journey, data kept after a reload, effects
  in another service or app, and errors the server really returns. Field rules, empty/error/loading rendering and layout
  belong to `ui:check` and (later) Vitest.
- **Through the UI.** `api(page, request)` is for setting up data and checking a result, not for skipping the journey.
- **Counts another spec can change are not exact.** Submissions, enrolments and similar figures grow as other
  specs run; match them with a pattern or read them from the API.
- **Selectors:** roles and visible Vietnamese text first (`getByRole`, `getByLabel`, `getByText`); no CSS classes.
- **No waits on time.** Wait for a URL, a response or a visible state; never `waitForTimeout`, except the OTP turn and,
  in `film.spec.ts` only, `hold(page)` at the end of a journey so the film shows the outcome for a moment.
- **A real bug is a finding, not a fix.** Mark the case `test.fail()` with a one-line reason and report it; never edit
  `src/`.
- Each case title starts with its id from `e2e/COVERAGE.md` (`G-03 …`); filmed journeys are `F1 …`–`F9 …`.
