# The Rive files: the tutor owl, the streak flame, the certificate

**Last verified:** 2026-10-28 against the Rive editor files below and the cinx-web working tree (no git yet)
**Files:** `public/rive/`, `src/shared/ui/learn/rive-runtime.ts`, `RiveOwl.tsx`, `owl-skins.ts`, `owl-bus.ts`,
`StreakFlame.tsx`, `src/features/owl/pop/`, `src/features/auth/onboarding/{HatchOwl.tsx,scene/}`,
`src/features/player/components/finished/`

The editable source of `public/rive/owl.riv` is the Rive editor file "Cú Cinx"
(`editor.rive.app/file/cu-cinx/2635859`) in the operator's Rive account; the export can lag behind it until it is
exported again. **When this note and the editor file
disagree, the file wins; fix the note.** `RiveOwl` reads only the view-model properties it names, so an export may
carry items and moves the app does not use yet.

## The contract with the app

- Artboard `Owl`, state machine `Owl`, view model `Owl` (bound with `autoBind`).
- `RiveOwl.tsx` › `RiveOwl` sets the mood booleans from `data-state`, fires a trigger when `data-cue` changes, writes
  the outfit numbers from `data-skin`, and drives `lookX`, `lookY`, `sleepy` and `flying` itself.
- The outfit is one number per slot, 0 meaning the default. `owl-skins.ts` › `OWL_SLOTS` gives the slot order and
  `RIVE_CODES` maps a wardrobe code to its number. A new slot goes last in `OWL_SLOTS`, so an older `data-skin`
  still reads as "default" for it.
- The wardrobe catalog (codes, slots, unlock rules) lives in the learning service (`owl_skin`, seeded by Flyway).
  A new item needs four things: its art and number in the Rive file, a `RIVE_CODES` entry, a catalog row, and a
  200×200 transparent still at `public/rive/skins/owl-<code>.png` (`owl-skins.ts` › `skinThumb`).

## Cues and moods in the app

- **The cue bus.** A screen sends a one-off reaction with `owl-bus.ts` › `emitOwlCue(kind, context)`. Today the
  senders are:
  - the in-video answer (`PlayerVideo.tsx`): `praise`, or `cheer` only when the server says
    `VIDEO_QUESTION_ANSWER_INCORRECT`;
  - the quiz result (`QuizLesson.tsx`): `praise` from `PASS_SCORE` up, `cheer` below it;
  - a player tab change: `peek`.

  `context` (`answer` or `quiz`) picks the corner owl's bubble, `common:owl.pop.<kind>.<context>`.
- **Who plays a cue.** `praise` and `cheer` play in the tutor panel's owl while the panel is open
  (`useAgentStore` › `open`). Otherwise they play in the corner owl, `features/owl/pop/OwlPop.tsx`, which is mounted in
  `RootLayout`. Every other kind plays only in the panel's owl (`AgentChat.tsx`).
- **The tutor owl's mood.** `AgentChat.tsx` › `owlState` reads the running turn:
  - a tool step still running → `reading`;
  - answer text streaming → `writing`;
  - anything else while the turn runs → `thinking`.
- **The corner owl and the splash.** The corner owl's Rive canvas starts when the player opens (`useArmOwlPop`), so
  the splash has played, hidden, before the first answer. After that it renders only while it is shown.

## One artboard per file

An export carries only the file's main artboard, plus Rive's own watermark artboards on a plan with the splash. A
second artboard in the same file, new or duplicated, is not exported (checked 2026-10-28), so a new piece gets its own
Rive file. The Rive MCP edits the active editor tab only and cannot create files: the operator creates and opens them.

## How the owl file is built

- **Slot layers** (Palette, Head, Face, Effect, Hold): one state per item, each a one-frame timeline, entered from
  Any State when the slot's number equals the item's number. Every state keys the opacity of every item in its
  slot; a property a state leaves unkeyed keeps the previous state's value, so an item missing from one state
  stays on screen.
- **Palettes** key every coloured part: feathers, face, eye bed (`fx_bed`, the mask's three gradient stops), scarf,
  pin and the wing shades. A new part whose colour depends on the palette is keyed in every palette timeline.
- **Mood layer** holds the moves. Each Mood timeline keys, at frame 0, the opacity of the move props (`readBook`,
  `rb_flip`, `writeBook`, `writePencil`, `thumbL`, `cheerHeart`), the hold holders (`holdChest`, `holdWing`),
  `eyesFx` and the eye rings, unless it animates them. A new Mood timeline does the same, or it inherits whatever
  the last move left.
- **Expressive eyes:** `eyesFx` sits right under `v3_mask`; its bed fills the mask's eye holes and the variants
  (`eyesHappy`, `eyesStar`, `eyesHeart`, `eyesSoft`) draw on top. Moves switch them by opacity; they are not a slot.
- **Held items:** the book is in `holdChest` (on the body, behind the right wing), so it stays put when the wing
  moves. The lantern is in `wingR` › `holdWing` › `lnTip`. In every timeline that rotates `wingR`, `lnTip` carries
  the same keys negated, which keeps the lantern upright; editing `wingR`'s keys means mirroring them again.
- **The egg** (the welcome): `shift > hatchRoot > hatchIn > owl` (hatchRoot sits at the feet, so scaling it scales the
  owl about them) and `shift > egg` in front (`eggBottom`, `eggLid`, `eggWhole` for the seamless closed egg,
  `eggCrack` with a trim path, `eggSparks`). Layer `Egg`: EggNone at entry; `egg` true → EggClosed (the owl hidden
  inside); trigger `hatch` → EggHatch (wobble, crack, the lid lands on the head and slides off; the owl stays in the
  bottom shell); `egg` false → EggNone. Only this layer keys these nodes. The onboarding welcome scene
  (`HatchOwl.tsx`, driven by `scene/WelcomeScene.tsx`) hatches it, sets `egg` false as the owl rises out of the shell,
  and sets `flying` for its flight (docs/overflow-moments.md).
- **Exports with the splash** (the plan the files sit in, see the export's watermark artboards) play it for about two
  seconds on every new canvas, and the state machine does not move on during it (`rive-runtime.ts` ›
  `RIVE_SPLASH_MS`). Each moment mounts its canvas early or shows a still meanwhile. A headless capture waits about
  five seconds before it acts, or it catches the wave on load.

## The streak flame

- Source: its own Rive file (`editor.rive.app/file/untitled/2688668`); export `public/rive/flame.riv`.
- Artboard `Flame` 120×150 (the flame stands on the bottom edge), state machine `Flame`, view model `Flame`: number
  `days`, trigger `flare`. Layers:
  - `Idle`: a 6 s loop: breath, sway, blinks at 2.5 s and 5.5 s, glance, sparks, stars, embers.
  - `Tier`: entered from Any State on `days` ranges and crossfaded over 450 ms. Sleep is for 0, the grey flame of a
    lost streak (half-closed lids, a drooping mouth); then 1–2, 3–6, 7–29, 30–99 and 100+.
  - `Flare`: the bounce with happy eyes and hearts.
- A still per tier, `public/rive/flame/flame-<0|1|3|7|30|100>.png`, shows while the splash plays and when effects are
  off; it is a render of the Rive file and is rendered again whenever the art changes.
- Used by `StreakFlame.tsx` (the Today card's chip in `WeekCard`, and the caption badge of the lesson celebration in
  `OwlCelebration`, which plays `flare` when the lesson raised the streak) and, large, by the streak moments
  (`docs/overflow-moments.md`).

## The certificate

- Source: its own Rive file (`editor.rive.app/file/untitled/2688670`); export `public/rive/certificate.riv`.
- Artboard `Certificate` 260×140, state machine `Certificate`: Hidden at entry, trigger `play` → Play (the scroll
  unrolls from the middle, the seal stamps at 0.85 s, ring, ribbons, shine; it holds the last frame), `done` true →
  Done (the resting frame). `FinishedStage.tsx`'s timings follow Play; change them together.
- `certificate-done.png` is a render of Done (the dialog's still with effects off); `certificate-seal.png` is the seal
  alone (the one that flies into the certificate row).
- The course-finished moment: `FinishedStage` mounts on the last lesson (its canvases pass the splash hidden),
  `CourseFinishedDialog` starts it and follows its phase (`finished/store.ts`).
