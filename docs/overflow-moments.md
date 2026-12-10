# Overflow moments

The rare moments that burst over the whole window, not just a card: a streak milestone, a lost streak and its relight,
a finished course, and the end of onboarding flowing into the app. Each plays once and never when decorative
motion is off (`useDecorativeMotionOff`: reduced motion, or effects off in Hồ sơ › Hiển thị).

## The layer

- `src/shared/ui/overflow/stage.ts` › `openStage` opens one full-window layer: a particle canvas, room for the moment's
  own elements (`el`), and every Web Animation it starts (`anim`), so `close` stops all of it. It is `aria-hidden` and
  never takes the pointer. It sits on the modal layer; `behind: true` puts it inside a dialog's backdrop, under the panel.
- `src/shared/ui/overflow/particles.ts` › `createParticles` is the canvas engine (DPR at most 2, the loop runs only while
  particles live): kinds such as comet, ember, confetti, cap and sparkle; an `attract` target that particles spiral into,
  `seek` to gather at points (`textPoints`), and `pop` for shapes that overshoot in and shrink away.
- The moments come from the demos in `claude-dev/2026-10-28-overflow-moments/` (plan § Reference); change a moment's
  feel there first, then port it.

## The moments

| Moment | Where | Code | Played once by |
|---|---|---|---|
| Milestone 7 / 30 / 100 | Học tập của tôi, from the WeekCard chip | `features/my-learning/components/streak-moment/` | `celebratedMilestone` on the account |
| Lost streak (3 days or more) | Học tập của tôi, the chip's flame turns grey | same | `lostStreak` on the account |
| Relight | the lesson celebration's badge | `features/owl/celebration/OwlCelebration.tsx`, `use-lesson-celebration.ts` › `relit` | the streak itself (0 → 1) |
| Course finished (caps or fireworks, at random) | over and behind the course-finished dialog | `features/player/components/finished/bursts.ts` | `cinx:finished-shown:<courseId>` in localStorage |
| Onboarding → the app | from the onboarding page into the landing page (`returnUrl`) | `features/auth/onboarding/scene/` | onboarding itself happens once |

- **The account's record:** `GET /api/v1/learning/streaks/me` carries `celebratedMilestone` and `lostStreak`.
  `PUT /api/v1/learning/streaks/me/seen` with `{ milestone }` or `{ lost: true }` records a moment when it starts.
  A broken streak resets `celebratedMilestone`, so the next 7 days are celebrated again.
- **While a streak moment plays,** the chip shows the count before it and hides its flame while the big one is out
  (`use-streak-moment.ts`).
- **The big flame** is a second `FlameRive`, mounted hidden as soon as a moment is pending so the free-plan splash
  passes first. If it is not ready within 3 s, the chip just updates.

## The onboarding scene

- **Where it lives.** `WelcomeScene` is mounted in `RootLayout`, so it outlives the onboarding page.
  - `OnboardingPage` arms it on mount: the egg, which is the owl's Rive canvas in `HatchOwl`, sits on the aside's
    `[data-moment-egg]` slot and passes its splash there.
  - When the profile is saved, the page calls `play` with the chosen topics and `returnUrl`.
- **The sequence** (`scene/sequence.ts` › `playWelcome`):
  - the night spreads out of the aside and the app is opened under it;
  - the egg hatches, the night fades to the scene, and things picked by the topics orbit the owl (`scene/items.ts`);
  - the owl flies fast and its brush wipes the scene off the landing page.

  The pace is the operator's choice from the demo's sliders (constants at the top of `sequence.ts`).
- **What the landing page marks** (the learner's home: `features/home/components/HillHero.tsx` and, for a learner with
  no course yet, the recommendations row right under it; `EmptyLibrary` on "Học tập của tôi" carries the same marks):
  - `[data-moment-owl]`: where the owl lands; shown only right after onboarding (`useWelcomeScene` › `spot`,
    `landed`);
  - `[data-moment-greeting]`: the heading whose letters pop;
  - `[data-moment-slot]`: where the course cards land, with their thumbnails read from the slot's image.

  A page without these marks still works: the owl ends at the top and the cards are swept away.
- **Skipping:** a tap or Escape. With effects off, the page goes straight to the app.

## Preview

Routes in `src/dev/preview/routes.ts` (fixtures in `src/dev/fixtures/shell.ts` › `streakFixture`):
`learning-streak-7`, `learning-streak-30`, `learning-streak-100`, `learning-streak-lost`, `player-relight`,
`player-finished-caps`, `player-finished-fireworks`, `onboarding-done` (flags `onboarding-done+newbie`: the scene
runs on load and lands on a learner with no course) and `learning-new`.
