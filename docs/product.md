# The product: roles, journeys and the words for them

**Last verified:** 2026-11-15 against `src/app/router.tsx` and `src/shared/i18n/vi/*.json`

Read this when a request names a screen, a role or a journey and you do not yet know
where it lives. People on the team speak in the Vietnamese UI terms below; the code uses
the English folder names. What cinx is, the business rules and one spec per feature live in
the workspace docs (`../../docs/README.md`, Vietnamese); this file maps those features to routes and folders.

## Roles

| Role | Where | Guard |
|---|---|---|
| Guest | public routes | none |
| Learner | learning routes | `RequireAuth` (signed in and onboarded); `/onboarding` needs only `RequireSession` |
| Instructor | `/instructor/**`, the "Studio" | `RequireRole anyOf=["INSTRUCTOR"]` |
| Admin | not in this app: cinx-fe-admin | — |

Guards: `src/app/guards/`. `RequireAuth` shows "Checking your session…" until the current profile (`GET /profiles/me`)
and the onboarding status are known. A learning page therefore always renders with the profile in hand, and has no
loading or error state of its own for it. In preview, a fixture that fails or holds `/profiles/me` stops at the session
screen instead of showing a page state.

## Main journeys

- **Learn:** `/` (Trang chủ) or `/week` (Học tập của tôi) → `/learning/:courseId` player (video, quiz, notes,
  Q&A, tutor) → `/review` (Ôn tập hôm nay) → `/my-learning` and its certificates tab.
- **Find and buy:** `/courses` → `/courses/:courseId` → `/cart` → `/checkout` →
  `/orders/:orderId`; subscriptions on `/plans`.
- **Plan a path:** `/learning-paths` → `/learning-paths/new?start=ai|template|manual` →
  `/learning-paths/workspace/:sessionId` with CozX inline.
- **Meet:** `/campus` (Plaza, zones, clubs, events; 2D or 3D) and, for instructors, `/instructor/campus`.
- **Teach:** `/instructor/inbox` (Hộp việc) → `/instructor/courses` →
  `/instructor/courses/:courseId/edit` (Soạn khoá) → per-course work, learners, quizzes, team, settings.

## Glossary: Vietnamese term → route → folder

Routes: `src/app/router.tsx` › `router`; instructor pages: `src/features/instructor/pages/InstructorRoutes.tsx`.
Labels: `src/shared/i18n/vi/<ns>.json`, keys written `ns:key`. Folders are under `src/features/`.

| Term | Route | Folder | i18n key |
|---|---|---|---|
| Khám phá (catalog) | `/courses` | catalog | common:nav.explore |
| Chi tiết khoá học | `/courses/:courseId` | catalog | course:breadcrumb |
| Lộ trình {tên} (curated) | `/paths/:pathId` | catalog | path:title |
| Giảng viên (public page) | `/instructors/:instructorId` | instructors | instructors:title |
| Gói đăng ký / Bảng giá | `/plans` | plans | plans:title |
| Chính sách | `/policies`, `/policies/:slug` | policies | policies:listTitle |
| Đăng nhập / Bắt đầu học | `/login`, `/register` | auth | common:nav.signIn |
| Hoàn tất hồ sơ | `/onboarding` | auth | onboarding:title |
| Trang chủ (learner home) | `/` for a signed-in learner (`HomePage.tsx` › `HomePage` → `LearnerHomePage`); a guest gets the landing page, an instructor is redirected to `/instructor/courses` | home | common:nav.home |
| Tuần của tôi | `/week`: renders "Học tập của tôi" (`HomePage.tsx` › `WeekHome` → `MyLearningPage`), and the nav tab "Học tập của tôi" is active there too; `features/week` holds its cards | my-learning, week | common:nav.myLearning |
| Ôn tập hôm nay | `/review` (from the week's ReviewCard only) | review | review:title |
| Học tập của tôi | `/my-learning` | my-learning | common:nav.myLearning |
| Chứng chỉ (learner) | `/my-learning?tab=certificates` | my-learning | myLearning:certs.title |
| Vào học (player) | `/learning/:courseId?lessonId=` | player (via learning) | player:journey.title |
| Lab lập trình (learner) | `/learning/:courseId?lessonId=` when the lesson kind is `LAB` (`PlayerPage` mounts `lab/LabEntry.tsx`: `LabA` for a CODE lab, `LabProject` for a PROJECT lab, `LabEnvironment` for an ENVIRONMENT lab; the lab tutor is `lab/LabAgentPage.tsx`, placement `lab_player`) | player/components/lab; API `src/shared/api/endpoints/lab-api.ts` (learning `/api/v1/assessments/labs/**`) | player:lab.eyebrow · studio:editor.type.LAB |
| Ghi chú / Hỏi đáp | player tabs | player | player:notes.title · player:qna.title |
| CozX · Gia sư bài này (course tutor) | panel in the player | assistant › `AgentPage`, mounted by `player/pages/PlayerPage.tsx` (`LabAgentPage` on a LAB lesson) | player:tutor.title |
| Lộ trình học (my paths) | `/learning-paths` | paths | common:nav.paths |
| CozX · Lộ trình học | inline chat in the path workspace | assistant › `AgentChat` (mounted by `PathWorkspacePage`) | paths:copilot.title |
| CozX (dock) | bottom-right button on every page except those in `AgentDock` › `NONE` | assistant › `AgentDock` | assistant:launcher |
| Campus | `/campus` | campus | campus:title · campus:nav.tab |
| Giỏ hàng / Thanh toán / Hoá đơn | `/cart`, `/checkout`, `/orders/:orderId`, `/payment/cancel` | cart, checkout | cart:title · cart:checkout.title |
| Hồ sơ | `/user-profile?tab=…` | profile | profile:title |
| Thông báo (learner) | bell + profile tab | notifications, profile | common:nav.notifications |
| Tổng quan (Studio) | `/instructor/dashboard` | instructor/overview | studio:nav.overview |
| Hộp việc · Đã xử lý | `/instructor/inbox`, `/inbox/done` | instructor/inbox | studio:nav.inbox · studio:done.title |
| Khoá học (Studio) | `/instructor/courses` (`?new=1` opens create) | instructor/courses | studio:nav.courses |
| Tổng quan khoá | `/instructor/courses/:courseId` | instructor/course/overview | studio:course.menu.overview |
| Soạn khoá | `/instructor/courses/:courseId/edit` | instructor/editor | studio:editor.title |
| Lab lập trình (Studio) | `/instructor/courses/:courseId/edit?lesson=<lessonId>` when the lesson kind is `LAB` (`LessonEditor` mounts `LabEditor`: Code \| Project choice, then S3 for CODE or `lab/project/` for PROJECT) | instructor/editor/lessons/lab | studio:editor.type.LAB · studio:editor.lab.* |
| Điểm lab tối thiểu (certificate condition) | course settings and the inbox's certificate-conditions dialog | instructor/course/settings, instructor/inbox/tools | studio:cond.lab |
| Việc · Học viên · Quiz · Đội ngũ · Cài đặt | `/instructor/courses/:courseId/{work,learners,quizzes,team,settings}` | instructor/course/* | studio:course.menu.* |
| Chứng chỉ (Studio) | `/instructor/certificates` | instructor/certificates | studio:nav.certificates |
| Campus (Studio) | `/instructor/campus` | instructor/campus | studio:nav.campus |
| Thông báo (Studio) | `/instructor/notifications` | instructor/notifications | studio:notifPage.title |
| Hồ sơ giảng viên | `/instructor/profile` | instructor/profile | studio:profile.title |
| CozX · Trợ lý giảng dạy | launcher in `StudioShell` | assistant | assistant:drawer.titleInstructor |

Development only: `/dev/components` (the primitives gallery), `/dev/preview` (screens on
fixtures; the list is `src/dev/preview/routes.ts`) and `/dev/review` (design boards, `src/dev/review/boards/`).

## Traps in the names

- The guest nav label "Lộ trình học" (`common:nav.paths`) links to `/courses`, not
  `/learning-paths` (`LearnNav.tsx`).
- `/courses/:id/watch` redirects to the player; `/courses/edit/:id` and
  `/instructor/courses/create` redirect into the Studio.
- `community` holds the course Q&A (`CourseQnA`, its API calls); the player's "Hỏi đáp" tab (`LessonQnA`) and the
  campus board's "Hỏi đáp khoá học" tab both mount it.
- The Studio phone bar holds five items: Tổng quan, Khoá học, Hộp việc, "Thêm" (a sheet with Chứng chỉ and Campus, `StudioMoreSheet`) and CozX. Campus is also in the account menu (`StudioUserMenu`).
- To list every route today: `grep -n 'path:' src/app/router.tsx src/features/instructor/pages/InstructorRoutes.tsx`.
