# cinx-web design system

**Last verified:** 2026-10-18 against the cinx-web working tree (no git yet); § Frames A and C on 2026-11-22
**Files:** `src/styles/globals.css`, `src/shared/ui/**`, `src/shared/lib/utils.ts`, `tools/check-tokens.mjs`

**When this note and `globals.css` disagree, `globals.css` wins; fix the note.** The live references are
`/dev/components` (every primitive as a specimen) and `/dev/preview` (every screen on fixtures, all states).

## Direction

One brand on the Chàm palette, two areas.

- **Learner, "tactile path".** The main action presses: `tactile` gives a solid bottom edge in a darker tone.
  Surfaces are white on a cool lavender-grey canvas. No league, no XP.
- **Studio (instructor area), "calm tool".** Same palette; denser type, radius one step smaller, Be Vietnam Pro,
  hairlines and soft elevation instead of depth. Task first: the overview counts the work, the inbox does it.
  Buttons and form controls use `rounded-ctl`, semibold labels and a 1px ring (`features/instructor/ui/classes.ts`
  › `btn`, `editor/ui/field-classes.ts` › `inputClass`). Small print that only explains goes behind an ⓘ
  (`editor/ui/Tip.tsx` › `InfoTip`); every icon-only control is an `IconButton`, its tooltip is its name.
- **The course editor, glass.** The editor carries `data-ed-style="glass"` (`editor/editor-styles.css`): a calm
  lavender ground (one hue), frosted cards and bars, cards that rise in one after another, and the "Tiếp theo"
  island in liquid glass. A lesson's settings are bordered cards (`lessons/LessonBits.tsx` › `Section`) with an icon
  tile, the main one in the lesson kind's tint (`editor/ui/kind-tint.ts`); a lesson kind's icon, in the Studio and on
  the learner's side alike, comes from `shared/lib/lesson-kinds.ts` › `LESSON_KIND_ICON`; switches sit right after their label
  (`editor/ui/settings.tsx` › `InlineSwitch`). Deep work opens a workspace dialog (quiz, subtitles).

## Tokens (`src/styles/globals.css`)

Names are Tailwind's own, so `tailwind-merge` merges them; values are ours. Plain `@theme`, never `@theme inline`,
so the studio scope can redefine them on a subtree.

| Group | Learner | Studio (`[data-area="studio"]`) |
|---|---|---|
| Type `xs sm base lg xl 2xl 3xl 4xl` | 12 13 14 16 18 22 28 36 px | 12 12.5 13 15 17 20 24 30 px |
| Radius `sm md lg xl` | 8 12 16 20 px | 6 10 12 16 px |
| Radius `ctl` (a Studio form control: input, select, button) | 8 px | 8 px |
| Font `font-learn` | Plus Jakarta Sans | Be Vietnam Pro |
| Elevation `shadow-xs sm md lg` | hairline · card · raised · float (`--elevation-*` on `:root`) | same |
| Motion | `duration-fast/base/slow` = 120/180/320 ms; `ease-standard`, `ease-spring` | same |

- **Colours:** `canvas surface soft line line-strong fg fg-muted fg-subtle brand brand-hover brand-subtle
  brand-depth on-brand pop pop-subtle pop-depth on-pop ink ink-depth ok ok-subtle ok-strong warn warn-subtle
  warn-strong bad bad-subtle bad-strong star ai ai-subtle scrim`. Text on a tint uses the `*-strong` shade
  (AA); `*` alone is for icons and fills. Never white on `pop`.
- **Z layers, bottom to top:** `z-sticky` 30 (purchase and bulk bars) · `z-nav` 40 (LearnNav, StudioShell) ·
  `z-fab` 45 (assistant) · `z-overlay` 50 (sheets, drawers, menus, popovers) · `z-modal` 60 (dialogs, confirm,
  command palette) · `z-toast` 70 (toasts, tooltips). No other z-index.
- **Overlay helpers:** `animate-sheet-up`, `animate-drawer-in`, `animate-fade-in`, `animate-pop-in`; `pb-safe`
  for bottom sheets and bars.
- **Studio scope:** `StudioLayoutRoute` puts `data-area="studio"` on `<html>` (`InstructorRoutes.tsx`), so
  portaled dialogs and toasts get it too. The body font is `font-learn` (`index.html`).
- `shadow-*` inlines its value, which is why it points at `--elevation-*`; `z-*` layers and durations are
  `@utility` rules (Tailwind's own namespaces for them are undocumented).

## Primitives (`src/shared/ui`)

Use these before writing a raw element; a missing one is added here with a gallery specimen first.

| Primitive | File | Notes |
|---|---|---|
| Button | `Button.tsx` | variants primary, tactile, secondary, soft, ghost, ok, danger, dangerSoft, link; sizes sm, md, lg, icon, iconSm; `loading`, `asChild` |
| Field, Input, Textarea | `Field.tsx` | Field wires id, `aria-describedby`, `aria-invalid` into the control inside it |
| Select, SelectItem | `Field.tsx` | Radix: the open list is ours too (not the OS widget), on `z-float` so it opens above a modal; arrow keys, typeahead; `name` submits in a form. A native `<select>` fails `pnpm lint`; Studio uses the `Select` in `editor/ui/settings.tsx` (this one in the Studio control look) |
| Checkbox, Radio | `Field.tsx` | the whole label is the target |
| Switch | `Switch.tsx` | Radix; with `label` the row toggles |
| Tabs | `Tabs.tsx` | Radix; `look` line or pill |
| Dialog, Sheet | `Dialog.tsx` | Radix; one scrim (`bg-scrim`); Dialog on `z-modal`, Sheet (bottom or right) on `z-overlay` |
| Tooltip | `Tooltip.tsx` | Radix; `TooltipProvider` in `app/providers.tsx` |
| Badge | `Badge.tsx` | tones neutral, brand, ok, warn, bad, ai, pop, solid; `bad` only for work that is actually late |
| Card | `Card.tsx` | `interactive`, `padding`, `asChild` |
| PageHeader | `PageHeader.tsx` | the h1 and its actions; hero art goes below, never instead of the action |
| StickyActionBar | `StickyActionBar.tsx` | `bottom` lifts the assistant button (`body[data-fab-lift]`) |
| Chip | `Chip.tsx` | filter and toggle chips (`pressed`, `count`), removable applied filters (`onRemove`); replaces the studio `chip()` |
| Accordion, Collapsible | `Accordion.tsx` | Radix; chapters, FAQ, folding panels; height animates on the motion tokens |
| Progress | `Progress.tsx` | `role=progressbar` with a required `label`; tones brand, pop, ok |
| Avatar | `Avatar.tsx` | photo, or first+last initials on a tint fixed per name; falls back when the image fails |
| Kbd | `Kbd.tsx` | a key in a shortcut hint |
| Pagination, LoadMore | `Pagination.tsx` | numbered pages (a phone shows "5/12" between the arrows); "Xem thêm" for feeds |
| Table | `Table.tsx` | on a card, scrolls sideways inside it; `numeric` cells, `interactive` rows, sticky header |
| BottomNav | `BottomNav.tsx` | the phone tab bar below `md`: a floating blurred capsule off the bottom edge, up to five items (route or action), the current one on a `brand-subtle` pill; marks `body[data-bottom-nav]`, and `--bottom-nav-h` (80px: the capsule plus 8px above and below) keeps the page and fixed bars clear of it |
| SearchSheet | `SearchSheet.tsx` | search behind an icon where a bar has no room for the field |
| StateCard, Skeleton | `learn/StateCard.tsx`, `learn/Skeleton.tsx` | empty/error block; shimmer placeholder |
| DropdownMenu, Popover | `DropdownMenu.tsx`, `Popover.tsx` | Radix, `z-overlay` |
| ConfirmModal, ToastContainer | `shared/ConfirmModal.tsx`, `shared/ToastContainer.tsx` | mounted once in `app/providers.tsx`; ConfirmModal is on Dialog; one toast stack (`toast-store`, with an optional action and its countdown) above the assistant button (`--toast-bottom`); the editor's `ToastStore` forwards to it |

Studio wrappers still in use: `StudioDialog` (on Radix, divided header and footer) and `ConfirmDialog` in
`features/instructor/ui`; the `btn()`, `ctl`, `field`, `chip()` recipes in `features/instructor/ui/classes.ts`
are superseded by the primitives and are migrated screen by screen. `BottomSheet` keeps its own focus handling,
because it stays mounted while closed.

### Button labels

A label is short: one to three words. What the action does in detail goes in a `Tooltip`, never into the
label. Pick the form by the action's role:

- **Icon only, with a tooltip and `aria-label`:** a self-evident action — collapse, close, history, search,
  settings, previous/next week. A panel toggle's tooltip names its key (`Kbd`).
- **Icon and text:** the screen's primary action, or an action whose icon alone is ambiguous ("Học tiếp",
  "Bận hôm nay").
- **Text only:** a choice or a navigation where an icon adds nothing ("+10 phút/ngày", "Để sau").

On a phone, a secondary action that needs a label on desktop collapses to its icon (`max-sm:sr-only` on the
label) and keeps its tooltip. Example: the path hero's "Chỉnh trong workspace" became "Chỉnh", icon-only on phones.

### Lists of rows: inset grouped

A list of rows on a surface (settings, the phone profile menu, orders, the wishlist, friends) is an inset grouped
list, as in iOS settings and macOS System Settings:

- one `rounded-lg bg-surface` per group, with no outline and no shadow;
- the group's title above it in small caps;
- groups apart by spacing;
- a hairline between rows that starts where the row's text starts and stops at its right padding.

The hairline is the `divide-inset-*` utility (`globals.css`). The number is the spacing step of the left inset:
`divide-inset-5` for `px-5` rows, `divide-inset-15` past a `size-8` tile in `px-4` rows. `--divide-end` is the right
padding, 1rem unless the container sets it (`[--divide-end:1.25rem]`). Controls keep their outline: inputs, chips,
choice tiles, secondary buttons. A destructive row stands alone in the last group.

## The ratchet

`pnpm lint` runs `tools/check-tokens.mjs`: per file, the count of `text-[..]` sizes, `rounded-[..]`,
`shadow-[..]`, hex in classes, `z-[..]`/`z-N`, `tracking-[..]`, `leading-[..]`, arbitrary spacing,
`max-/min-[Npx]:` breakpoints and scrollers may not grow past `tools/token-baseline.json`, and a new file starts at 0
(`src/dev` excluded). A scroller is a class string with `overflow-auto` or `overflow-scroll` (any axis) that names no
scrollbar style; it shows the operating system's default bar. Name one in the same string: `scrollbar-thin`,
`quiet-scroll` (hidden until the element scrolls) or `[scrollbar-width:none]`. The baseline counts every kind
together, per file. After migrating a screen, `pnpm tokens:update` lowers the baseline; `pnpm lint` prints the
current count.

## Frames

**Learner:**
- **A · top nav** (`LearnNav`) on browse and learn pages, and on the cart. From `md` it shows the tabs (Trang chủ, Học tập
  của tôi, Lộ trình học, Campus); the search field from `lg`, an icon (`SearchSheet`) below. An in-page left sidebar only
  where a page needs one (catalog filters, account settings). A learner's `/` is the home
  (`features/home/pages/LearnerHomePage.tsx`): the landing's hill as its hero with the lesson to resume, then today, the
  week, the path, recommendations and new courses. "Tuần của tôi" lives inside "Học tập của tôi": `/week` renders it, and
  its tab stands for it.
- **Phone (below `md`), signed in:** `BottomNav` with Trang chủ, Học tập, Khám phá, Campus and, where the page has an
  assistant, Trợ lý. Five places fit, so Lộ trình is reached from the home's path card and from Học tập. A guest keeps
  the top bar and the ☰ menu.
- **B · focus header** in the player (`PlayerHeader`): "← Học tập", where you are, chapter segments, the ring; no tab
  bar. Side columns slide whole (the column clips a fixed-width panel, `duration-slow`): the outline closes with « or
  `[` and reopens from a tab at the left edge; the assistant docks on the right like on every page (`]` toggles it). Below `lg` the outline is a
  sheet (`BottomSheet`, closed with X) and "Bài tiếp" is pinned (`StickyActionBar`).
- **C · minimal header** (`features/checkout/components/CheckoutHeader.tsx`) on checkout, order and a cancelled
  payment: the mark, the three steps, "Thanh toán an toàn"; no tab bar; on a phone the main action is pinned
  (`StickyActionBar`). The cart is on frame A, so a buyer can still move around (operator, 2026-11-21).

**Studio:** one top bar (`StudioShell` › `StudioBar`): mark, account and role, the sections with an underline on
the current one and a dot where work waits, ⌘K search, "Trang học viên", "Tạo khoá học", bell. Its breakpoints are
container queries on the bar, so a docked assistant folds it as a narrower window would. Below `md` the sections
give way to `BottomNav` (Tổng quan, Khoá học, Hộp việc with its count, Chứng chỉ, Trợ lý), except in the course
editor, which has its own peek bar. A course's pages keep their left menu (`course/CourseMenu.tsx`) from 900px; below
it the editor opens them in a sheet and every other course page shows them as a scrolling tab row on top
(`course/CoursePhoneBar.tsx`). Pages that fill the screen stop above the tab bar (`--bottom-offset`).
`[data-area="studio"]` keeps a scroll padding the height of the assistant button, so Tab never stops under it.
Studio pages cross-fade (`transitions.css`); the learner side slides.

**The assistant:** one agent chat, `AgentChat` (`features/assistant/agent/`), docked by `AgentDock` around every
route in `RootLayout`: a soft column on the right (inset 8px, `rounded-xl`, `shadow-md`, width 340–560 by drag or ←/→,
slides on `duration-slow`) that narrows the page from `xl` (1280 px) up; between `md` and `xl` it floats over the right of the page (the page keeps its own breakpoints, `AgentDock.tsx` › `floats`; operator, 2026-11-15), marked `data-audit-overlay` so `ui:check` does not count what it covers; full screen above the tab bar below `md`. A page
says what it is with `<AgentPage placement pageName context />`; one that says nothing gets the general assistant. The
conversation follows the learner across pages; the learner and Studio assistants are separate conversations. Closed, it
is `AssistantFab` bottom right (`z-fab`), or the tab bar's "Trợ lý" (`lib/launcher-store.ts`). The path workspace keeps
`AgentChat` as its own column. Inside: answers without bubbles, the work folded to one line, proposals decided in the
thread, and a composer that carries the page plus at most two "@" items and a context meter (compact, start new).

**The page follows the agent:** the assistant has no client-side tools; what it wrote arrives as `changed` events
(and on an approved card), and `applyAgentChanges` (`agent/changes.ts`) refreshes the queries that show it. A row the
agent added or changed carries the AI bar for 6 s: `agentMarkClass` + `AgentBadge` "Agent vừa thêm/sửa"
(`agent/AgentMark.tsx`), static under reduced motion; paths and the workspace use it today (`useAgentMark`). A path
is built in front of the learner: the announced phases show at once and fill one by one (`PhaseList` › `PendingPhases`).
The agent never moves the page: it offers link cards (`AssistantAnswer` › `AgentLinks`, "Học từ 03:12", "Mở lộ
trình"). A turn runs on when its view goes; one that ends unseen is announced by a toast that opens its result
(`agent/watch.ts`).

**Bottom of the screen:** `body[data-bottom-nav]` pads the page, raises toasts and sets `--bottom-offset`; every
fixed bottom bar stands on `bottom-(--bottom-offset)` and carries `data-pinned-bar`, which adds its height to
`scroll-padding-bottom` so keyboard focus never lands under it (WCAG 2.4.11). From `md`, where the assistant button
floats, `html` keeps the same clearance for it (`--fab-clearance`), on the learner side as in Studio.

**Learner core:**
- "Học tập của tôi" is three tabs (`Tabs`): Hôm nay (`week/components/TodayPlan.tsx`: one hero with the day's single
  primary, also on a rest day; `WeekCard`, `WeekStrip`, `DayAgenda` with `heroPrimary`, catch-up choices with the finish
  date each gives), Khoá học (`LibraryBar`, the library), Thành tích (`HabitStrip`, `CertificateShelf`). On a phone the
  primary follows as a small pill once the hero scrolls away.
- A learning path is shown by its named phases (`phase` on each item; course runs when it has none):
  the scene (`PathScene`) keeps the key stops (first, middle, here, last) as billboards on a wide scene and names on
  the gates on a narrow one, at most 10 lamps per edge, the pin names the phase; "Tất cả bài học" is `PathLessons`
  (an `Accordion` of phases). The workspace edits phases (`workspace/PhaseList.tsx`: rename in place, split at a
  lesson, merge up; "Chia giai đoạn" turns a course-grouped draft into phases).

**Account:**
- Hồ sơ (`ProfilePage` › `ProfileView`): the learner card (`StudentCard`) above the grouped menu (`ProfileMenu`), one
  section beside them; below `lg` the card and the menu as a grouped list are the home, and a section opens on its own
  with "← Hồ sơ". The card's record is three seals of one scalloped shape in brand and lime (`CardRecord`): each a link,
  an empty one dashed and faint, one earned since the last visit pressed in once. Sections are settings rows
  (`SettingsParts` › `SettingsGroup`, `SettingRow`); the form's draft shows in a save bar (`SaveBar`).
- Notifications: one row everywhere (`features/notifications/components/NotificationRow.tsx`, `dense` in the bell),
  grouped by day; the bell panel (`BellBody`) is the same for learners and Studio.

**Ôn tập** (`/review`, `features/review/components/ReviewSession.tsx`): a focus page without the footer. One question
is a card on a deck of the rest, on a soft wash that grows with the screen. Checking turns the same rows into the
answer (`ReviewQuestion`: all five question types on primitives, number keys and Enter), with "Vì sao" and one line
saying where the question went (`VerdictLine`). The summary drops the visit's cards into the five Leitner boxes and
lists the return days. Hôm nay's entry is `TodayReviewCard`.

**Onboarding** (`/onboarding`, `features/auth/onboarding/OnboardingStage.tsx`): a full-page stage without LearnNav. The
owl's corner on the left (the egg warming in a ring that fills with the six steps, the question in a speech bubble,
"Bạn đã chọn") and the answer panel on the right, its actions always in one row. One question per screen: tiles with a
descriptor and a key number, then a simulation of what the answer changes (`Simulations.tsx`); Enter moves on. The
welcome scene hatches the egg at the finish.

**Trang giảng viên** (`/instructors/:instructorId`, `features/instructors/components/InstructorCard.tsx`): one wide profile card
across the top (ringed round portrait with the verified mark, the partner credential under it, the name, the bio's
first sentence, the figures as icon-led lines in `InstructorMetaLines`), a brand wash with pale arcs on its right. A
pinned bar under LearnNav holds the tabs and, once the card has scrolled away, the face and name. Courses use the
full width; a free course reads "Miễn phí" and the certificate is one badge in grid and list.

**Find and buy:**
- Catalog (`CoursesPage`): the featured path hero, then results; filters are one quiet column (`CatalogFiltersRich`:
  a plain title per group, its own "Bỏ chọn", one control kind per group, thin rules) in the sidebar from `lg` and in
  `CoursesFilterSheet` below it. Every choice applies at once.
- Course page (`CourseDetailRoute`, parts in `catalog/components/course/`): the dark stage with the ticket beside the
  title (`CourseStage.tsx` › `CourseHeroMain`, `PurchaseTicket`), the outline as a road (`OutlineRoad`, rows `LessonRow`), the path the course belongs to as a 3D
  road (`CoursePathRoad`: stops the box clips are `inert`, each stop's ring is the focus target), related courses
  as a sideways rail with arrows (`CourseRail`). Below `lg` the buy action is pinned (`CoursePurchaseBar`).
- Cart, checkout, order (frame C): the summary is a dark ticket with tear notches (`CartSummary`, `TicketSkeleton`
  while loading), lines are rows (`CartLine`); the order page is one band per status (paid, pending with
  `OrderSteps`, cancelled) beside the receipt as torn paper with a status stamp (`OrderReceipt`). Secondary actions
  beside a primary share `LEVEL_SECONDARY` (`features/checkout/lib/actions.ts`) so the pair sits level; the footer is
  `LearnFooter compact`. Every course is sold: no "free" or "0đ" wording.

**Plans and policies:**
- Gói đăng ký (`PlansRoute`): the cycle switch in the header ("−17%" chip, `CycleSwitch`), "Gói của tôi" as one band
  (`PlanStrip`), three plan cards whose finish rises with the tier (`PlanCards`, `plan-cards.css`): frosted glass for
  the free plan, liquid glass on ink for the featured one (`recommendedOf`, the only lime action), gold for the priciest
  (`lib/plans.ts` › `tiersOf`); text on gold is one solid dark bronze with a light edge. Hover changes light only, never
  a card's place, so an action stays under the pointer. The comparison (`PlanCompare`): heads carry price and the
  same actions as the cards and stick under the nav; rows sit in folding groups; on a phone each row's name takes its
  own line above the values, so every plan fits without scrolling sideways.
- Chính sách: the list rows lead with the type's icon (`PolicyTypeIcon`) and mark a policy published in the last 45
  days; below `lg` the reading page opens on the title and a bar under the nav names the section in view and opens the
  contents in a sheet (`PolicyReadBar`, `lib/use-reading.ts`).

## Motion

Tokens: `duration-fast/base/slow` (120/180/320 ms), `ease-standard`, `ease-spring` (§ Tokens). By role:

- feedback: fast, no delay;
- menus and toasts: fast to base, exit shorter than enter;
- dialogs and sheets: base, spring;
- page changes: base, with Studio cross-fading and the learner side sliding (`transitions.css`);
- highlight on change: slow plus a fade of about 1.5s (`AgentMark`).

Animate only transform and opacity. Every motion has a reduced-motion version. How to choose and check motion:
`~/Src/.claude/skills/ui-motion/`. Heroes, mascots and celebrations: `~/Src/.claude/skills/animation/`.

## Icons

`lucide-react` 1.x. Use the canonical names, not aliases: `message-circle-question-mark`, `circle-play`,
`circle-question-mark`, `chart-bar`/`chart-column`, `loader` (not `loader-circle`), `trash` (not `trash-2`).

## Anti-patterns

- A one-off value where a token exists: the ratchet catches the counted kinds; review catches the rest.
- Token names from memory or from an old note: read `globals.css`.
- Telling a sticky header is stuck with an `IntersectionObserver` on a sentinel: a jump past the line (a fast fling,
  a scroll to an anchor) goes from "out" to "out" and never fires. Measure the sentinel on scroll, once per frame
  (`plans/components/PlanCompare.tsx` › `stuck`).
- A Dialog or a confirm opened from inside a **modal** Popover while the Popover stays open: the two Radix focus
  traps hand focus back and forth until the stack overflows (`RangeError: Maximum call stack size exceeded` on the
  first click in the dialog). Close the Popover first, or keep it open only while no confirm is
  (`campus/pages/HudA.tsx` › the people popover).
- Cream/beige background + italic accent word + mono captions: reads as a generic AI template.
- Covers made only of stock photos of people; use the instructor's own thumbnail.
- Figures as a stat strip: big numerals over small labels between dividers, 2×2 ruled numeral grids. The operator
  has rejected it many times; say the figures in words, one icon-led line each (`InstructorMetaLines`).
- League tables, XP or leaderboards.
- A left sidebar as the learner's main navigation; a dark sidebar in the studio.
- Hard 1px borders plus black primary buttons plus Inter in the studio.
- White text or icons on `pop`.
- Red on everything waiting; keep `bad` for what is late.
- Emoji in UI copy. Say **"Lộ trình học"**, not "Mục tiêu nghề".
