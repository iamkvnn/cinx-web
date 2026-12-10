# UX writing: cinx's voice and words

The project data the `ux-writing` skill reads (the method is in `~/Src/.claude/skills/ux-writing/`). The names of
screens and roles, Vietnamese term to route to folder, are in [`product.md`](product.md) § Glossary. That is the
glossary; this file does not repeat it. Strings live in `src/shared/i18n/vi` and `en`, never in components.

## Voice

| Trait | Means | Does not mean |
|---|---|---|
| **Gần gũi** | "bạn"; plain everyday Vietnamese; short sentences | slang, emoji, exclamation marks everywhere |
| **Rõ ràng** | says what happens and what to do next | vague reassurance ("Đã xảy ra lỗi") |
| **Động viên** | celebrates progress, frames gaps as the next step | gamified hype (XP, leaderboards), guilt ("Bạn đã bỏ lỡ…") |

The learner side is warmer. The Studio is more matter-of-fact: instructors work there daily, so labels are
shorter and status comes first.

## Tone by moment

| Moment | Pattern | Example |
|---|---|---|
| Success | past tense + what now | "Đã gửi duyệt · Thường mất 1–2 ngày" |
| Saving | state, never a dialog | "Đang lưu…" → "Đã lưu" |
| Load error | "Không tải được {thing}" + likely cause + retry | "Không tải được đơn hàng. Có thể mạng đang chập chờn. Thử lại" |
| Action error | "Chưa {action} được" + why + what to do | "Chưa đặt được hàng. Thẻ bị từ chối, thử phương thức khác" |
| Empty, first run | what goes here + the action | "Chưa có bài nào trong chương này · Thêm bài" |
| Empty, filtered | nothing matched + clear | "Không có khoá khớp bộ lọc · Xoá bộ lọc" |
| Destructive | question with the object | "Xoá chương 2 và 4 bài trong đó?" · button "Xoá chương" |

## Settled words

| Say | Not | Why |
|---|---|---|
| Lộ trình học | Mục tiêu nghề | the product's term for a learner's plan (`design-system.md` § Anti-patterns) |
| Gửi duyệt | Submit, Nộp | instructors send a course for admin review |
| Bản cập nhật | Bản nháp (for a course on sale) | a draft of a published course; learners still see the version on sale |
| Hộp việc | Inbox, Hộp thư | the instructor's work queue |
| price in đồng, e.g. "499.000đ" | Miễn phí, 0đ, Free | there is no free access model (FREE removed, V36) |
| Thử lại | Retry, Tải lại | every retry button |
| CozX (a role after "·": "CozX · Trợ lý giảng dạy") | Trợ lý, Gia sư, cú, Copilot as its name | the assistant and the owl mascot are one character; outfit names keep "Cú" ("Cú nâu"); "CozX là trợ lý AI" keeps the AI disclosure |
| Credit CozX | Lượt hỏi, credit AI | one monthly pool, spent by every CozX use (`assistant.credits`) |
| Đơn đăng ký giảng viên, gửi đơn | Hồ sơ, nộp hồ sơ | "Hồ sơ giảng viên" is the instructor profile page in the Studio; the request to become one is an application (`/teach`) |
| Test case; "test mẫu" (visible), "test ẩn" (hidden), "test" when short ("Lời giải sai ở test 6") | Ca kiểm thử, ca, ca mẫu | a lab's graded input and output; the term programmers already use (operator, 2026-11-15). A test case is named by its position ("Test 3"); a name is optional |

## Patterns

- **Buttons:** one to three words, verb first ("Thêm bài", "Học tiếp"). Icon-only rules are in
  `design-system.md` § Button labels.
- **Counts:** a number plus a noun, with no plural form in Vietnamese ("3 bài"). English plurals go through i18next.
- **Time:** relative for under 7 days ("2 giờ trước", "hôm qua"), otherwise "12/10/2026". The exact time goes in a
  tooltip.
- **Money:** `Intl.NumberFormat("vi-VN")` + "đ", with a non-breaking space only before units written as words.
