import { expect, test, type Locator, type Page } from "@playwright/test";
import { WEB, accounts } from "../support/live";
import { pub } from "./agent1.helpers";

/** G-01…G-07: a visitor who has not signed in, on the seeded catalog (40 courses, 32 published). */
const me = accounts("agent1-guest-auth-onboarding");
const REACT = "React 19 thực chiến: xây dựng ứng dụng SPA";
const esc = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const courseLinks = (page: Page) => page.getByRole("main").locator('a[href^="/courses/"]');

type Course = { id: string; title: string; price?: number; discountedPrice?: number; ratingCount?: number };

/**
 * Activates a landing link from the keyboard and retries until the page moves: the landing scrolls smoothly (Lenis),
 * so a pointer click is chased, and a key press before the page has settled can be lost.
 */
async function follow(page: Page, link: Locator, to: RegExp) {
  await expect(async () => {
    if (new URL(page.url()).pathname === "/") await link.press("Enter", { timeout: 5_000 });
    await expect(page).toHaveURL(to, { timeout: 5_000 });
  }).toPass({ timeout: 45_000 });
}

/** Opens a course from the catalog search, the way a visitor finds it. */
async function openCourseFromSearch(page: Page, title: string) {
  await page.goto(WEB + "/courses?query=" + encodeURIComponent(title));
  await page.getByRole("link", { name: title }).first().click();
  await page.waitForURL(/\/courses\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  return page.url().split("/").pop() as string;
}

test("G-01 landing CTAs reach the catalog and sign-in", async ({ page }) => {
  await page.goto(WEB + "/", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Học lập trình bằng cách");

  // the top-rated courses link goes to the catalog, sorted
  await follow(page, page.getByRole("link", { name: "Xem tất cả khoá học" }), /\/courses\?sort=rating/);
  await expect(courseLinks(page).first()).toBeVisible({ timeout: 45_000 });

  // the hero call goes to Keycloak's registration form
  await page.goto(WEB + "/", { waitUntil: "domcontentloaded" });
  await follow(page, page.getByRole("link", { name: "Bắt đầu học miễn phí" }).first(), /\/realms\/cinx\//);
  await expect(page.locator("#password-confirm")).toBeVisible();

  // "Đăng nhập" in the top bar goes to the sign-in form
  await page.goto(WEB + "/", { waitUntil: "domcontentloaded" });
  await follow(page, page.getByRole("banner").getByRole("link", { name: "Đăng nhập" }), /\/realms\/cinx\//);
  await expect(page.locator("#username")).toBeVisible();
  await expect(page.locator("#kc-login")).toBeVisible();
});

test("G-02 catalog: search, category filter, sort and page change return real seeded courses; the URL keeps the state", async ({ page, request }) => {
  await page.goto(WEB + "/courses");
  await expect(courseLinks(page).first()).toBeVisible();
  const allCount = await courseLinks(page).count();
  expect(allCount).toBeGreaterThan(0);

  // search
  await page.getByRole("searchbox", { name: /Tìm trong/ }).fill("React");
  await expect(page).toHaveURL(/query=React/);
  await expect(page.getByRole("heading", { level: 1, name: "Kết quả cho “React”" })).toBeVisible();
  await expect(page.getByRole("link", { name: REACT })).toBeVisible();
  await page.getByRole("button", { name: "Xoá từ khoá" }).click();
  await expect(page).not.toHaveURL(/query=/);

  // category filter: the page shows exactly the courses the server lists for that category
  await page.getByRole("radio", { name: /^Lập trình Web/ }).first().click();
  await expect(page).toHaveURL(/categoryId=/);
  const categoryId = new URL(page.url()).searchParams.get("categoryId")!;
  const expected = (await pub(request, "/courses", { page: 1, size: 50, categoryId })).data as Course[];
  expect(expected.length).toBeGreaterThan(1);
  await expect(courseLinks(page)).toHaveCount(expected.length);
  await expect(page.getByRole("link", { name: expected[0].title })).toBeVisible();

  // sort by newest: the server's order is what the page shows
  const sorted = page.waitForResponse((r) => r.url().includes("/api/v1/courses?") && decodeURIComponent(r.url()).includes("createdAt"));
  await page.getByRole("combobox", { name: "Sắp xếp:" }).selectOption({ label: "Mới nhất" });
  const body = (await (await sorted).json()).data as (Course & { createdAt: string })[];
  const dates = body.map((c) => c.createdAt);
  expect(dates).toEqual([...dates].sort().reverse());
  await expect(page).toHaveURL(/sort=createdAt/);
  await expect(courseLinks(page).first()).toHaveAccessibleName(new RegExp(esc(body[0].title)));

  // reload keeps the filter and the sort
  await page.reload();
  await expect(page).toHaveURL(new RegExp(`categoryId=${categoryId}`));
  await expect(page.getByRole("combobox", { name: "Sắp xếp:" })).toHaveValue("createdAt,desc");
  await expect(courseLinks(page)).toHaveCount(expected.length);
  await expect(courseLinks(page).first()).toHaveAccessibleName(new RegExp(esc(body[0].title)));

  // page change: the second page lists the server's next twelve, and a reload stays on it
  const hrefs = (ids: Course[]) => ids.map((c) => `/courses/${c.id}`);
  const byRating = JSON.stringify({ rating: "DESC" });
  const firstTwelve = hrefs((await pub(request, "/courses", { page: 1, size: 12, sort: byRating })).data);
  const nextTwelve = hrefs((await pub(request, "/courses", { page: 2, size: 12, sort: byRating })).data);
  const shown = () => courseLinks(page).evaluateAll((links) => links.map((a) => a.getAttribute("href")));
  await page.goto(WEB + "/courses");
  await expect.poll(shown, { timeout: 45_000 }).toEqual(firstTwelve);
  await page.getByRole("navigation", { name: "Phân trang khoá học" }).getByRole("link", { name: "2", exact: true }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect.poll(shown, { timeout: 45_000 }).toEqual(nextTwelve);
  await page.reload();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByRole("navigation", { name: "Phân trang khoá học" }).getByRole("link", { name: "2", exact: true })).toHaveAttribute("aria-current", "page");
  await expect.poll(shown, { timeout: 45_000 }).toEqual(nextTwelve);
});

test("G-02b price sort lists the cheapest course first", async ({ page }) => {
  await page.goto(WEB + "/courses?sort=price,asc");
  const sorted = page.waitForResponse((r) => r.url().includes("/api/v1/courses?") && decodeURIComponent(r.url()).includes("discountedPrice"));
  await page.reload();
  const body = (await (await sorted).json()).data as Course[];
  const prices = body.map((c) => c.discountedPrice ?? c.price ?? 0);
  expect(prices).toEqual([...prices].sort((a, b) => a - b));
});

test("G-03 course page: curriculum, instructor link and reviews come from the seed", async ({ page, request }) => {
  const courseId = await openCourseFromSearch(page, REACT);
  const course = (await pub(request, `/courses/${courseId}`)).data;
  const curriculum = (await pub(request, `/courses/${courseId}/curriculum`)).data;

  // curriculum: one chapter per seeded section
  expect(curriculum.sections.length).toBeGreaterThan(0);
  await expect(page.getByRole("heading", { level: 3, name: /^Chương \d/ })).toHaveCount(curriculum.sections.length);
  await expect(page.getByRole("heading", { level: 3, name: new RegExp(`^Chương 1.*${curriculum.sections[0].title}`) })).toBeVisible();

  // reviews: the count the server reports, and real review rows
  expect(course.ratingCount).toBeGreaterThan(0);
  await expect(page.getByRole("link", { name: `Đánh giá · ${course.ratingCount}` })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: /Học viên đánh giá/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Hữu ích/ }).first()).toBeVisible();

  // the instructor link opens the public instructor page
  const instructor = page.getByRole("link", { name: /Giảng viên$/ }).first();
  await expect(instructor).toContainText(course.instructor.name);
  await instructor.click();
  await expect(page).toHaveURL(/\/instructors\/[0-9a-f-]{36}/);
  await expect(page.getByRole("heading", { level: 1, name: course.instructor.name })).toBeVisible();
});

test("G-04 learning path public page", async ({ page, request }) => {
  // a course that belongs to a path links "Xem cả lộ trình"
  await openCourseFromSearch(page, REACT);
  await page.getByRole("link", { name: "Xem cả lộ trình" }).click();
  await expect(page).toHaveURL(/\/paths\/[0-9a-f-]{36}$/);
  const pathId = page.url().split("/").pop();
  const detail = (await pub(request, `/learning/featured-paths/${pathId}`)).data;

  await expect(page.getByRole("heading", { level: 1, name: `Trở thành ${detail.roleTitle}` })).toBeVisible();
  expect(detail.courses.length).toBeGreaterThan(1);
  await expect(page.getByRole("heading", { level: 2, name: "Các khoá trong lộ trình" })).toBeVisible();
  for (const c of detail.courses as { title?: string; courseId?: string; id?: string }[]) {
    await expect(page.getByRole("link", { name: new RegExp(esc(c.title ?? "")) }).last()).toBeVisible();
  }

  // the first stage opens its course page
  await page.getByRole("link", { name: new RegExp(`^BẮT ĐẦU Ở ĐÂY.*${esc(detail.courses[0].title)}`) }).first().click();
  await expect(page).toHaveURL(/\/courses\/[0-9a-f-]{36}$/);
  await page.goBack();

  // a guest adding the whole path is sent to sign in
  await page.getByRole("button", { name: "Thêm cả lộ trình vào giỏ" }).click();
  await page.waitForURL(/\/realms\/cinx\//);
  await expect(page.locator("#username")).toBeVisible();
});

test("G-05 instructor public page: tabs, category filter, list/grid, share copies the link", async ({ page, request, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: WEB });
  const courseId = await openCourseFromSearch(page, REACT);
  const course = (await pub(request, `/courses/${courseId}`)).data;
  await page.getByRole("link", { name: /Giảng viên$/ }).first().click();
  await expect(page).toHaveURL(/\/instructors\/[0-9a-f-]{36}/);
  const instructorId = page.url().split("/").pop()!.split("?")[0];
  const listed = (await pub(request, "/courses", { page: 1, size: 50, instructorId })).data as Course[];
  expect(listed.length).toBeGreaterThan(1);
  await expect(page.getByRole("heading", { level: 1, name: course.instructor.name })).toBeVisible();

  // courses tab: every published course of the instructor
  const panel = page.getByRole("tabpanel");
  await expect(page.getByRole("tab", { name: /^Khoá học/ })).toHaveAttribute("aria-selected", "true");
  await expect(panel.locator('a[href^="/courses/"]')).toHaveCount(listed.length);

  // category filter narrows it to that category's courses
  const chips = page.getByRole("group", { name: "Danh mục" }).getByRole("button");
  const chip = chips.nth(1);
  const label = (await chip.textContent())!;
  const inCategory = Number(label.match(/(\d+)$/)![1]);
  await chip.click();
  await expect(page).toHaveURL(/categoryId=/);
  await expect(chip).toHaveAttribute("aria-pressed", "true");
  await expect(panel.locator('a[href^="/courses/"]')).toHaveCount(inCategory);

  // list view, kept after a reload
  await page.getByRole("button", { name: "Dạng danh sách" }).click();
  await expect(page).toHaveURL(/view=list/);
  await page.reload();
  await expect(page).toHaveURL(/view=list/);
  await expect(page).toHaveURL(/categoryId=/);
  await expect(page.getByRole("button", { name: "Dạng danh sách" })).toHaveAttribute("aria-pressed", "true");
  await expect(panel.locator('a[href^="/courses/"]')).toHaveCount(inCategory);
  await page.getByRole("button", { name: "Dạng lưới" }).click();
  await expect(page).not.toHaveURL(/view=list/);

  // about tab
  await page.getByRole("tab", { name: "Giới thiệu" }).click();
  await expect(page).toHaveURL(/tab=about/);
  await expect(page.getByRole("tab", { name: "Giới thiệu" })).toHaveAttribute("aria-selected", "true");
  await expect(panel.locator('a[href^="/courses/"]')).toHaveCount(0);

  // share copies the page address
  await page.getByRole("button", { name: "Sao chép liên kết trang này" }).click();
  await expect(page.getByText("Đã sao chép liên kết")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(page.url());
});

test("G-06 plans and policy pages render real published content", async ({ page, request }) => {
  // plans: the headings are the published plans' names
  const plans = (await pub(request, "/plans", { market: "VN", locale: "vi" })).data as { name: string; productLine: string }[];
  const learner = plans.filter((p) => p.productLine === "LEARNING");
  expect(learner.length).toBeGreaterThan(0);
  await page.goto(WEB + "/plans");
  await expect(page.getByRole("heading", { level: 1, name: "Chọn gói phù hợp với bạn" })).toBeVisible();
  for (const plan of learner) await expect(page.getByRole("heading", { level: 3, name: plan.name })).toBeVisible();
  await expect(page.getByRole("button", { name: "Đăng nhập để nâng cấp" }).first()).toBeVisible();

  // policies: the list is the published policies, and each opens with its real sections
  const published = ((await pub(request, "/policies")).data as { slug: string; title: string; status: string }[]).filter((p) => p.status === "PUBLISHED");
  expect(published.length).toBeGreaterThan(0);
  await page.goto(WEB + "/policies");
  await expect(page.getByRole("heading", { level: 1, name: "Chính sách của cinx" })).toBeVisible();
  for (const p of published) await expect(page.getByRole("link", { name: new RegExp(p.title) }).first()).toBeVisible();

  const first = published[0];
  await page.getByRole("link", { name: new RegExp(first.title) }).first().click();
  await expect(page).toHaveURL(new RegExp(`/policies/${first.slug}$`));
  const detail = (await pub(request, `/policies/${first.slug}`)).data as { title: string; sections: { heading: string }[] };
  await expect(page.getByRole("heading", { level: 1, name: detail.title })).toBeVisible();
  for (const section of detail.sections) await expect(page.getByRole("heading", { level: 2, name: new RegExp(`\\.${section.heading}$`) })).toBeVisible();

  // the footer reaches the same policy
  await page.goto(WEB + "/plans");
  // the footer links the policies list until the published policies have loaded
  const terms = page.getByRole("contentinfo").getByRole("link", { name: "Điều khoản" });
  await expect(terms).toHaveAttribute("href", /\/policies\/[^/]+$/);
  await terms.click();
  await expect(page).toHaveURL(/\/policies\/[^/]+$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("G-07 buy as a guest → Keycloak → back on the same course", async ({ page }) => {
  const courseId = await openCourseFromSearch(page, REACT);
  await page.getByRole("button", { name: /^Mua ngay/ }).first().click();
  await page.waitForURL(/\/realms\/cinx\//);

  await page.locator("#username").fill(me.learners[0]);
  await page.locator("#password").fill(me.password);
  await page.locator("#kc-login").click();

  // back on the course, signed in, and nothing was bought or checked out behind the visitor's back
  await page.waitForURL((url) => url.origin === WEB && !url.pathname.startsWith("/auth/callback"), { timeout: 30_000 });
  await expect(page).toHaveURL(new RegExp(`/courses/${courseId}$`));
  await expect(page.getByRole("heading", { level: 1, name: REACT })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Menu tài khoản/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "Đăng nhập" })).toHaveCount(0);
});
