# E2E coverage

One row per case; each case has one owner and one spec (plan: `claude-dev/2026-11-02-e2e-suite/plan.md`). The live
suite asserts journey outcomes on the real stack; `ui:check` owns layout and state rendering; unit/component tests
(Vitest, a later flow) will own field rules and client-side error handling. Result: pass · fail (finding Bn in `claude-dev/2026-11-02-e2e-suite/findings.md`) ·
skip (reason). Edited by the main session only; agents report their rows.

| Id | Case | Owner · spec | Result |
|---|---|---|---|
| **G** | **Guest** | agent1 · `live/guest.spec.ts` | |
| G-01 | Landing CTAs reach the catalog and sign-in | | pass |
| G-02 | Catalog: search, category filter, sort, page change return real seeded courses; URL keeps the state on reload | | pass |
| G-02b | Sort "Giá thấp → cao" lists the cheapest course first | | pass (B1 fixed) |
| G-03 | Course page: curriculum, instructor link, reviews from seed | | pass |
| G-04 | Learning path public page | | pass |
| G-05 | Instructor public page: tabs, category filter, list/grid, share copies the link | | pass |
| G-06 | Plans and policy pages render real published content | | pass |
| G-07 | Buy as a guest → Keycloak → back on the same course | | pass |
| **A** | **Auth** | agent1 · `live/auth.spec.ts` | |
| A-01 | Register a new account (verified through Keycloak admin) → signed in | | pass |
| A-02 | Wrong password shows Keycloak's error; right one signs in | | pass |
| A-03 | Reload keeps the session; sign out ends it (protected route asks to sign in) | | pass (sign-out as A-03b/c) |
| A-04 | A learner opening Studio is denied | | pass |
| **O** | **Onboarding** | agent1 · `live/onboarding.spec.ts` | |
| O-01 | A new account completes name, four questions, topics, agreement → profile saved, Học tập opens | | pass |
| O-02 | Skipping the goal questions and topics still saves the profile | | pass |
| O-03 | The agreement links the published policies | | pass |
| **L** | **Learning loop** | agent2 · `live/learning.spec.ts`, `review.spec.ts`, `paths.spec.ts`, `assistant.spec.ts` | |
| L-01 | Học tập shows the learner's enrolled courses, streak and activity | | pass |
| L-02 | Player: open a video lesson, mark complete → progress kept after reload | | pass |
| L-03 | Player: article and assignment lessons open; an assignment submission is kept | | pass |
| L-04 | Quiz: answer with one wrong → score shown; result kept after reload | | pass |
| L-05 | Notes: add a note in a lesson → listed after reload | | pass |
| L-06 | Q&A: ask a question → it appears for the course | | pass |
| L-07 | Ôn tập: a question missed in L-04 is due; the session completes and the summary shows | | skip (a missed question is due the next day) |
| L-08 | Learning paths: a seeded path is listed and opens; creating one needs the assistant service | | pass; create: skip (assistant not running) |
| L-09 | Workspace opens from a path | | skip (assistant not running) |
| L-10 | Assistant dock: one real chat turn (skip when no LLM endpoint) | | skip (assistant not running, no LLM) |
| L-11 | Certificate of a completed seeded course shows in Thành tích | | pass |
| **C** | **Account and commerce** | agent3 · `live/account.spec.ts`, `notifications.spec.ts`, `commerce.spec.ts` | |
| C-01 | Profile: edit name/bio → kept after reload | | pass |
| C-02 | Settings: the display and learning-profile switches kept after reload (the app has no notification preferences) | | pass |
| C-03 | Learning profile edit kept; owl wardrobe change kept | | pass |
| C-04 | Wishlist add from a course → listed; remove → gone | | pass |
| C-05 | Orders list shows seeded orders; an order page opens | | pass |
| C-06 | Cart: add two courses, remove one → total updates; kept after reload | | pass |
| C-07 | Coupon: an invalid code is refused by the server; a valid seeded voucher lowers the total | | pass |
| C-08 | Checkout → order created → redirect to the MoMo/VNPay sandbox; the order shows pending | | pass up to the pending order; redirect: skip (no gateway credentials) |
| C-09 | Payment cancel page: the order stays pending and payable; the page leads back to the cart | | pass |
| C-10 | Notifications: list, mark one read → unread count drops after reload | | pass |
| **S** | **Studio** | agent4 · `live/studio.spec.ts`, `studio-pages.spec.ts` | |
| S-01 | Dashboard and inbox show the instructor's real data; inbox item opens | | pass |
| S-02 | Create a course (title, category, price) → listed as draft | | pass |
| S-03 | Editor: add a section and an article lesson → kept after reload | | pass |
| S-04 | Editor: add a quiz lesson with questions in the quiz studio → kept | | pass |
| S-05 | Editor: video lesson with a seeded subtitle shows the subtitles panel | | pass |
| S-06 | Submit for review → status changes; the course leaves draft | | pass |
| S-07 | Course overview, learners, work, quizzes pages open with real data | | pass |
| S-08 | Team, settings, certificates, notifications pages open | | pass |
| S-09 | Instructor profile edit → shown on the public instructor page | | pass |
| **AD** | **Admin** | agent5 · `live/admin.spec.ts` | |
| AD-01 | Sign in with OTP; a non-operator account sees Forbidden | | pass |
| AD-02 | Course review: approve a submitted course (created by this test via an instructor) → published | | pass |
| AD-03 | Course review: reject with a reason → instructor sees rejected | | pass |
| AD-04 | Users: search, open, lock and unlock a test-created learner | | pass (B4 fixed) |
| AD-05 | Instructors list and detail | | pass |
| AD-06 | Categories: create, rename, delete a test category | | pass, incl. 409 on a used category (B2 fixed) |
| AD-07 | Coupons: create, edit, deactivate a test coupon | | pass |
| AD-08 | Policies: create a draft, publish a version | | pass |
| AD-09 | Featured content, daily quiz, owl skins: open, change one test item | | pass |
| AD-10 | Reports, AI reports, experiments, funnels, notifications pages open without errors | | pass; AI reports: 500 (assistant not running) |
| **F** | **Filmed journeys** (video) | agent6 · `live/film.spec.ts` | |
| F1 | New learner: register → onboarding → Học tập | | pass |
| F2 | Find and buy: search → course → cart → coupon → checkout → sandbox page | | pass, ends at the pending order (no gateway credentials) |
| F3 | Learn: enrolled seeded learner → player → quiz → progress → missed question in Ôn tập | | pass, ends on /review (nothing due the same day) |
| F4 | Instructor publishes: create course → lesson → submit → admin approves → in catalog and on the instructor page | | pass |
| F5 | Admin operations: OTP → coupon and policy → both take effect in the web app | | pass, coupon valid from now (B3 fixed) |
| F6 | Notifications: an action in one app → the bell updates in another | | pass (the Thông báo page, not the bell) |
