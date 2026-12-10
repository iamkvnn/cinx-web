import { expect, test, type APIRequestContext, type Browser, type Page } from "@playwright/test";
import { ADMIN, WEB, accounts, api, clearSession, hold, signIn, unique, verifyUser } from "../support/live";
import { findLesson, hasAttemptLeft, lessonUrl } from "./agent2.helpers";

/** Filmed journeys F1–F9 (video on, one continuous browser story each). Run with `--project=film`. */
const me = accounts("agent6-film");

test("F1 Học viên mới: đăng ký → onboarding → trang chủ", async ({ page }) => {
  const email = `${unique("film-f1").replace(/\s+/g, "-").toLowerCase()}@example.com`;
  const password = "Cinx-e2e-Pw-7391!";
  const name = "Linh Film";

  await page.goto(WEB + "/");
  await page.getByRole("link", { name: "Bắt đầu học", exact: true }).click();
  await page.waitForURL(/\/realms\/cinx\//);
  // the sign-up page wears the landing's hill (Keycloak theme): a moment on screen before the form is filled
  await expect(page.locator("#email")).toBeVisible();
  await hold(page, 1_500);
  await page.locator("#email").fill(email);
  await page.locator("#lastName").fill("Trần");
  await page.locator("#firstName").fill("Linh Film");
  await page.locator("#password").fill(password);
  await page.locator("#password-confirm").fill(password);
  await page.getByRole("button", { name: "Tạo tài khoản" }).click();

  // the realm wants a verified e-mail and no mail is sent locally: verified through Keycloak admin (the only non-UI step)
  await page.waitForLoadState("load");
  verifyUser(email);
  await page.context().clearCookies();
  // signs in the way the landing's "Đăng nhập" does, so the app comes back to "/" after onboarding
  await signIn(page, email, password, { path: "/login" });

  await page.waitForURL(/\/onboarding/);
  await page.getByRole("textbox", { name: /Họ và tên/ }).fill(name);
  await page.getByRole("button", { name: "Tiếp tục" }).click();

  for (const choice of ["Đi làm hoặc chuyển nghề", "Mới bắt đầu", "30", "Tiếng Việt"]) {
    await page.getByRole("radio", { name: new RegExp(choice) }).click();
    await page.getByRole("button", { name: "Tiếp tục" }).click();
  }

  const topics = page.getByRole("group", { name: "Chủ đề quan tâm" }).getByRole("button");
  await expect(topics.first()).toBeVisible();
  await topics.nth(0).click();
  await topics.nth(1).click();
  const agree = page.getByRole("checkbox", { name: /Tôi đồng ý/ });
  if (await agree.isVisible().catch(() => false)) await agree.check();
  await page.getByRole("button", { name: "Hoàn tất" }).click();

  // the finish plays the welcome scene, which opens the learner's home under it and lands the owl beside the greeting
  await expect(page).toHaveURL(new URL("/", WEB).href, { timeout: 40_000 });
  await expect(page.locator("[data-moment-greeting]")).toBeVisible({ timeout: 30_000 });
  await expect(page.locator("[data-moment-owl]")).toBeVisible({ timeout: 30_000 });
  await hold(page, 3_500);
  // a learner with no course yet meets the courses first, right under the hero
  await expect(page.getByRole("heading", { name: "Mới ra mắt" })).toBeVisible();
  await page.mouse.wheel(0, 500);
  await hold(page);
});

/** From the catalog: searches until a course the learner can still buy, adds it and opens the cart. */
async function addCourseToCart(page: Page) {
  // the seed has no free course and a learner may own some: the first search whose course is still for sale
  const add = page.getByRole("button", { name: "Thêm vào giỏ" });
  const inCart = page.getByRole("button", { name: "Bỏ khỏi giỏ" });
  for (const term of ["Python", "Pandas", "Flutter", "React Native", "Tiếng Anh", "Figma", "IELTS", "Git", "Photoshop", "Agile", "SEO", "Thuyết trình"]) {
    const search = page.getByRole("searchbox");
    await search.fill(term);
    await search.press("Enter");
    await expect(page).toHaveURL(/query=/);
    const card = page.locator("main a[href^='/courses/']").first();
    await expect(card).toBeVisible();
    await card.click();
    await expect(page).toHaveURL(/\/courses\/[0-9a-f-]{36}/);
    if (await add.or(inCart).first().isVisible({ timeout: 8_000 }).catch(() => false)) break;
    await page.goBack();
  }
  if (await inCart.isVisible().catch(() => false)) await inCart.click();
  await add.click();
  await expect(page.getByRole("link", { name: "Xem giỏ hàng" })).toBeVisible({ timeout: 45_000 });
  await page.getByRole("link", { name: "Xem giỏ hàng" }).click();

}

test("F2 Tìm và mua: tìm khoá → giỏ hàng → voucher → thanh toán sang cổng sandbox", async ({ page }) => {
  // seeded learners differ in used-up vouchers and carts: the next learner is tried when no seeded voucher fits
  const first = 6 + (Math.floor(Date.now() / 1000) % 20);
  let code = "";
  for (let attempt = 0; attempt < 4 && !code; attempt++) {
    if (attempt) await clearSession(page);
    await signIn(page, me.learners[6 + ((first - 6 + attempt) % 20)], me.password);
    await expect(page.getByRole("main")).toBeVisible();
    await page.getByRole("link", { name: "Khám phá" }).first().click();
    await expect(page).toHaveURL(/\/courses/);
    await addCourseToCart(page);
    await expect(page).toHaveURL(/\/cart/);
    for (const candidate of ["HOCVUI20", "COMBO2", "GIAM100K", "CHAOBAN50K"]) {
      await page.getByPlaceholder("Nhập mã giảm giá").fill(candidate);
      await page.getByRole("button", { name: "Áp dụng" }).click();
      const applied = page.getByText(new RegExp(`${candidate} · Giảm `));
      await expect(applied.or(page.getByText(new RegExp(`mã ${candidate}`, "i")))).toBeVisible();
      if (await applied.isVisible()) { code = candidate; break; }
    }
  }
  expect(code, "one seeded voucher is accepted").not.toBe("");
  await page.getByRole("button", { name: /Tiến hành thanh toán/ }).or(page.getByRole("link", { name: /Tiến hành thanh toán/ })).click();

  await expect(page).toHaveURL(/\/checkout/);
  await page.getByRole("radio", { name: /VNPay/ }).check().catch(() => page.getByText("VNPay").first().click());
  await page.getByRole("button", { name: /^Đặt hàng/ }).click();

  // the order is created and waits for payment; paying hands the browser to the provider, where the journey stops
  await expect(page.getByText("Hoàn tất thanh toán để vào học")).toBeVisible({ timeout: 30_000 });
  // paying hands the browser to the provider, where the journey stops. This stack has no gateway credentials, so
  // the server answers 400 "not available" for every provider: the journey then ends on the pending order (cut).
  let reachedProvider = false;
  for (const provider of [/Ví MoMo/, /VNPay/, /Thẻ quốc tế/]) {
    await page.getByRole("radio", { name: provider }).click();
    const answered = page.waitForResponse((r) => /\/orders\/[^/]+\/payments$/.test(r.url()) && r.request().method() === "POST");
    await page.getByRole("button", { name: "Thanh toán", exact: true }).click();
    const response = await answered;
    if (response.ok()) { reachedProvider = true; break; }
    expect(response.status(), "gateways not configured locally answer 400").toBe(400);
    await expect(page.getByText("Hoàn tất thanh toán để vào học")).toBeVisible();
  }
  if (reachedProvider) {
    await page.waitForURL((url) => !url.href.startsWith(WEB), { timeout: 30_000 });
    expect(page.url()).toMatch(/momo|vnpay|stripe|sandbox/i);
  } else {
    await expect(page.getByText("Chờ thanh toán").first()).toBeVisible();
    await expect(page.getByText(`Voucher ${code}`)).toBeVisible();
  }
  await hold(page);
});

/** Answers every question of the open quiz attempt with its first option (or a text), then submits. */
async function answerQuiz(page: Page) {
  for (let q = 0; q < 15; q++) {
    const choice = page.getByRole("radio").or(page.getByRole("checkbox")).first();
    const text = page.getByPlaceholder("Nhập câu trả lời");
    if (await choice.isVisible().catch(() => false)) await choice.click();
    else if (await text.isVisible().catch(() => false)) await text.fill("không biết");
    const submit = page.getByRole("button", { name: "Nộp bài" });
    if (await submit.isEnabled().catch(() => false)) { await submit.click(); return; }
    await page.getByRole("button", { name: "Câu tiếp" }).click();
  }
  throw new Error("quiz has no submit button");
}

/**
 * A quiz allows a few attempts per learner, so the learner and quiz are picked off camera (a context without video):
 * the first of learners 0–5 (F2 uses 6–25) with an unfinished quiz that has an attempt left.
 */
async function quizLearner(browser: Browser, request: APIRequestContext) {
  for (let n = 0; n < 6; n++) {
    const context = await browser.newContext();
    try {
      const probe = await context.newPage();
      await signIn(probe, me.learners[n], me.password, { path: "/my-learning" });
      const a = await api(probe, request);
      const quiz = await findLesson(a, "QUIZ", (c, l) => hasAttemptLeft(a, c, l)).catch(() => undefined);
      if (quiz) return { email: me.learners[n], quiz };
    } finally {
      await context.close();
    }
  }
  throw new Error("no film learner has a quiz attempt left; reseed (scripts/seed/seed.py run)");
}

test("F3 Học: vào khoá đã ghi danh → hoàn thành bài → quiz sai một câu → tiến độ → Ôn tập", async ({ page, browser, request }) => {
  const { email, quiz } = await quizLearner(browser, request);
  await signIn(page, email, me.password, { path: "/my-learning" });
  await page.goto(lessonUrl(quiz));
  await expect(page).toHaveURL(/\/learning\//);

  const progress = page.getByText(/^\d+\/\d+ bài$/).first();
  await expect(progress).toBeVisible();
  const before = Number((await progress.innerText()).split("/")[0]);

  // read an article on the way (marked read), then open the course's quiz from the outline
  const start = page.getByRole("button", { name: /Bắt đầu lượt/ });
  const markRead = page.getByRole("button", { name: "Đánh dấu đã đọc" });
  if (await markRead.isVisible().catch(() => false)) {
    await markRead.click();
    await expect(page.getByText("Đã hoàn thành bài").or(page.getByText("Đã đọc")).first()).toBeVisible();
  }
  if (!(await start.isVisible().catch(() => false))) await page.getByRole("button", { name: /Kiểm tra nhanh/ }).first().click();
  await expect(start).toBeVisible();
  await start.click();
  await answerQuiz(page);

  await expect(page.getByText(/Bạn trả lời đúng \d+\/\d+ câu/)).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/Đạt rồi|Chưa đạt/).first()).toBeVisible();
  await expect.poll(async () => Number((await progress.innerText()).split("/")[0]), { timeout: 20_000 }).toBeGreaterThanOrEqual(before);

  // a missed question joins Ôn tập on its Leitner schedule (box 1 = the next day), so today the page may show the empty state
  const [, right, total] = (await page.getByText(/Bạn trả lời đúng \d+\/\d+ câu/).innerText()).match(/(\d+)\/(\d+)/)!;
  expect(Number(right), "first-option answers miss at least one question").toBeLessThan(Number(total));
  await page.goto("/review");
  await expect(page.getByRole("heading", { name: /Ôn tập hôm nay/ }).or(page.getByText("Hôm nay không có câu nào cần ôn")).first()).toBeVisible();
  await hold(page);
});

const COVER = new URL("../../public/course-detail/trailer.png", import.meta.url).pathname;
const PDF = Buffer.from("%PDF-1.1\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF");

/** An instructor creates a course with a cover and an article, then submits it for review (all in Studio). */
async function submitCourse(page: Page, instructor: string, title: string) {
  await signIn(page, instructor, me.password, { path: "/instructor/courses" });
  await page.getByRole("button", { name: /Tạo khoá học/ }).or(page.getByRole("link", { name: /Tạo khoá học/ })).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.locator("#create-title").fill(title);
  // the category list is the app's own Select (Radix), not a native <select>: open it and take the first category
  await dialog.locator("#create-category").click();
  await page.getByRole("option").first().click();
  await dialog.locator("#create-description").fill("Khoá dựng bởi bài kiểm thử end-to-end để xuất bản.");
  await dialog.locator("#create-price").fill("199000");
  await dialog.getByRole("button", { name: "Tạo và bắt đầu soạn" }).click();
  await expect(page).toHaveURL(/\/instructor\/courses\/[^/]+/);

  // the cover is required before submitting
  await page.getByRole("button", { name: /Trang giới thiệu/ }).click();
  await page.locator('input[type="file"][accept="image/*"][multiple]').setInputFiles(COVER);
  await expect(page.getByText("1 ảnh").first()).toBeVisible({ timeout: 40_000 });

  await page.getByRole("button", { name: /Thêm chương/ }).first().click();
  await page.keyboard.type("Chương mở đầu");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: /Thêm bài/ }).first().click();
  await page.getByPlaceholder("Tên bài mới").fill("Bài đọc đầu tiên");
  await page.getByRole("radio", { name: "Bài đọc" }).click();
  await page.getByPlaceholder("Tên bài mới").press("Enter");
  await page.getByRole("button", { name: /Bài đọc đầu tiên/ }).first().click();

  // an article's content is a document file
  await page.locator('input[type="file"]:not([accept^="image"])').first().setInputFiles({ name: "tai-lieu.pdf", mimeType: "application/pdf", buffer: PDF });
  await expect(page.getByText("Mọi bài đã có nội dung")).toBeVisible({ timeout: 40_000 });

  await page.getByRole("button", { name: "Gửi duyệt", exact: true }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: /Gửi duyệt/ }).click();
  await expect(page.getByText("Đang chờ duyệt").first()).toBeVisible({ timeout: 20_000 });
  await hold(page, 1_000);

}

test("F4 Giảng viên xuất bản: tạo khoá → bài học → gửi duyệt → admin duyệt → có trong danh mục", async ({ page }) => {
  const title = unique("Khoá film");
  await submitCourse(page, me.instructors[0], title);

  // the platform admin reviews it in the admin app (same tab, a fresh browser session)
  await clearSession(page);
  await signIn(page, me.admin, me.password, { app: "admin", path: "/courses" });
  await page.getByPlaceholder("Tìm kiếm khóa học...").fill(title);
  await page.getByRole("row", { name: new RegExp(title) }).first().click();
  await expect(page).toHaveURL(/\/courses\/[^/]+$/);
  await page.getByRole("button", { name: "Phê duyệt" }).click();
  await expect(page).toHaveURL(/\/courses$/, { timeout: 20_000 });
  await page.getByPlaceholder("Tìm kiếm khóa học...").fill(title);
  await expect(page.getByRole("row", { name: new RegExp(title) }).getByText("Đã xuất bản")).toBeVisible({ timeout: 20_000 });

  // the learner site now lists it, and so does the instructor's public page
  await clearSession(page);
  await page.goto(WEB + "/courses?query=" + encodeURIComponent(title));
  const card = page.getByRole("link", { name: new RegExp(title) }).first();
  await expect(async () => { await page.reload(); await expect(card).toBeVisible({ timeout: 4_000 }); }).toPass({ timeout: 60_000 });
  await card.click();
  await expect(page.getByRole("heading", { name: new RegExp(title) }).first()).toBeVisible();
  await page.getByRole("button", { name: /Tô Thanh Phong/ }).or(page.getByRole("link", { name: /Tô Thanh Phong/ })).first().click();
  await expect(page).toHaveURL(/\/instructors\//);
  await expect(page.getByText(title).first()).toBeVisible({ timeout: 20_000 });
  await hold(page);
});

test("F5 Vận hành admin: OTP → mã giảm giá + chính sách → có hiệu lực trên web", async ({ page }) => {
  const code = `FILM${Date.now().toString(36).toUpperCase()}`;
  const slug = `film-${Date.now().toString(36)}`;
  const policyTitle = unique("Chính sách film");

  await signIn(page, me.admin, me.password, { app: "admin", path: "/coupons" });
  await page.getByRole("button", { name: /Thêm mã mới/ }).click();
  const coupon = page.getByRole("dialog");
  await coupon.getByPlaceholder("VD: SUMMER20").fill(code);
  await coupon.getByRole("spinbutton").first().fill("10");
  await coupon.getByPlaceholder("VD: 200000").fill("200000");
  // the picker popovers open below the viewport, so their buttons are clicked by event; validity: from now until 23:00 today (the pickers' own "Hôm nay" shortcut, then the hour list)
  await coupon.getByRole("button", { name: /Chọn ngày/ }).first().click();
  await page.getByRole("button", { name: "Hôm nay" }).dispatchEvent("click");
  await page.getByRole("button", { name: "Xác nhận" }).dispatchEvent("click");
  await coupon.getByRole("button", { name: /Chọn ngày/ }).first().click();
  await page.getByRole("button", { name: "Hôm nay" }).dispatchEvent("click");
  const hour23 = page.getByRole("button", { name: "23", exact: true });
  await hour23.nth((await hour23.count()) - 2).dispatchEvent("click");
  await page.getByRole("button", { name: "Xác nhận" }).dispatchEvent("click");
  await coupon.getByRole("button", { name: "Lưu lại" }).click();
  // the list is paged and unsorted, so a saved coupon is proven at checkout below
  await expect(coupon).toBeHidden({ timeout: 20_000 });

  await page.goto(ADMIN + "/policies");
  await page.getByRole("button", { name: /Thêm|Tạo/ }).first().click();
  const policy = page.getByRole("dialog");
  await policy.getByPlaceholder("vi-du: dieu-khoan-su-dung").fill(slug);
  await policy.getByPlaceholder("Tiêu đề chính sách...").fill(policyTitle);
  await policy.getByPlaceholder("Mô tả tóm tắt ngắn gọn về chính sách này...").fill("Bản chính sách do hành trình film tạo.");
  await policy.getByRole("button", { name: /Thêm mục/ }).click();
  await policy.getByPlaceholder("Nhập tiêu đề mục (ví dụ: 1. Quyền lợi)").fill("1. Phạm vi");
  await policy.getByPlaceholder("Nhập nội dung dưới dạng markdown...").fill("Nội dung kiểm thử của bản chính sách mới.");
  await policy.getByRole("button", { name: "Tạo bản nháp" }).click();
  await page.getByPlaceholder("Tìm kiếm chính sách...").fill(policyTitle);
  const row = page.getByRole("row", { name: new RegExp(policyTitle) });
  await expect(row).toBeVisible({ timeout: 20_000 });
  await row.getByRole("button", { name: "Đăng tải" }).click();
  await expect(row.getByText("Công khai").first()).toBeVisible({ timeout: 20_000 });

  // in the web app: the new coupon is accepted at checkout and the policy page shows the new version
  await clearSession(page);
  await signIn(page, me.learners[26 + (Math.floor(Date.now() / 1000) % 4)], me.password);
  await page.getByRole("link", { name: "Khám phá" }).first().click();
  await addCourseToCart(page);
  await expect(page).toHaveURL(/\/cart/);
  await page.getByPlaceholder("Nhập mã giảm giá").fill(code);
  await page.getByRole("button", { name: "Áp dụng" }).click();
  await expect(page.getByText(new RegExp(`${code} · Giảm `))).toBeVisible();

  await page.goto("/policies/" + slug);
  await expect(page.getByText(policyTitle).first()).toBeVisible({ timeout: 20_000 });
  await hold(page);
});

test("F6 Thông báo: admin từ chối khoá → chuông của giảng viên cập nhật → mở thông báo", async ({ page }) => {
  const title = unique("Khoá film");
  const instructor = me.instructors[1];
  await submitCourse(page, instructor, title);

  await clearSession(page);
  await signIn(page, me.admin, me.password, { app: "admin", path: "/courses" });
  await page.getByPlaceholder("Tìm kiếm khóa học...").fill(title);
  await page.getByRole("row", { name: new RegExp(title) }).first().click();
  await page.getByRole("button", { name: "Từ chối" }).click();
  await page.getByRole("dialog").getByRole("textbox").fill("Ảnh bìa chưa rõ, mời giảng viên chỉnh lại.");
  await page.getByRole("button", { name: "Xác nhận từ chối" }).click();
  await expect(page).toHaveURL(/\/courses$/, { timeout: 20_000 });

  // back in the web app as the instructor: the bell gets the item (a reload is allowed)
  await clearSession(page);
  await signIn(page, instructor, me.password, { path: "/instructor/notifications" });
  const item = page.getByText(new RegExp(title)).first();
  await expect(async () => { await page.reload(); await page.getByRole("button", { name: /^Khoá học/ }).or(page.getByText("Khoá học", { exact: true })).first().click(); await expect(item).toBeVisible({ timeout: 4_000 }); }).toPass({ timeout: 60_000 });
  await item.click();
  await expect(page.getByText(new RegExp(title)).first()).toBeVisible();
  await hold(page);
});

test("F7 Giỏ hàng có thanh điều hướng: thêm khoá → giỏ → sang Trang chủ rồi quay lại → thanh toán", async ({ page }) => {
  await signIn(page, me.learners[6 + ((Math.floor(Date.now() / 1000) + 7) % 20)], me.password, { path: "/login" });
  // the learner's home, with its own tab
  await expect(page.getByRole("link", { name: "Trang chủ" }).first()).toHaveAttribute("aria-current", "page");
  await hold(page);
  await page.getByRole("link", { name: "Khám phá" }).first().click();
  await expect(page).toHaveURL(/\/courses/);
  await addCourseToCart(page);
  await expect(page).toHaveURL(/\/cart/);
  await expect(page.getByRole("heading", { name: "Giỏ hàng" })).toBeVisible();
  await hold(page);

  // the cart keeps the main nav: one click to the home, the cart icon brings the buyer back
  await page.getByRole("link", { name: "Trang chủ" }).first().click();
  await expect(page).toHaveURL(new URL("/", WEB).href);
  await expect(page.locator("main h1").first()).toBeVisible();
  await hold(page);
  await page.getByRole("link", { name: "Giỏ hàng" }).first().click();
  await expect(page).toHaveURL(/\/cart/);
  await hold(page, 1_000);

  // paying keeps the focused three-step header
  await page.getByRole("link", { name: /Tiến hành thanh toán/ }).first().click();
  await expect(page).toHaveURL(/\/checkout/);
  await expect(page.getByText("Thanh toán an toàn").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Trang chủ" })).toHaveCount(0);
  await hold(page);
});

/** The seeded FUNCTION lab "Tổng đoạn con lớn nhất" (TypeScript nâng cao), set up for this learner by flow 2026-11-14-lab-a-code-io. */
const LAB = { learner: "khoa.vo2@seed.example.com", course: "5eed9185-c6c1-530e-a7ea-d7c72851257f", lesson: "5eed9727-7307-5bf1-9f9a-6678c59e3b4a" };

/** Replaces the editor's text: insertText skips the editor's auto-indent, so the code lands as written. */
async function writeCode(page: Page, code: string) {
  const editor = page.locator(".cm-content").first();
  await editor.click();
  await page.keyboard.press(process.platform === "darwin" ? "Meta+A" : "Control+A");
  await page.keyboard.press("Delete");
  await page.keyboard.insertText(code);
}

test("F8 Coding lab: chạy thử sai → sửa → nộp bài đạt", async ({ page }) => {
  // the only learner with the lab's prerequisite done (range agent3, used here and nowhere else in the film)
  await signIn(page, LAB.learner, me.password, { path: `/learning/${LAB.course}?lessonId=${LAB.lesson}` });
  await expect(page.locator(".cm-content").first()).toBeVisible({ timeout: 60_000 });
  await hold(page);

  await page.getByRole("combobox", { name: "Ngôn ngữ" }).click();
  await page.getByRole("option", { name: /Python/ }).click();
  // a first try that adds everything up: right on all-positive samples, wrong once a negative appears
  await writeCode(page, "class Solution:\n    def maxSum(self, nums: List[int]) -> int:\n        return sum(nums)\n");
  await hold(page, 1_000);
  await page.getByRole("button", { name: "Chạy thử" }).click();
  await expect(page.getByText("Sai kết quả").first()).toBeVisible({ timeout: 120_000 });
  await hold(page, 2_500);

  // Kadane's walk, then a graded submission
  await writeCode(page, "class Solution:\n    def maxSum(self, nums: List[int]) -> int:\n        best = cur = nums[0]\n        for x in nums[1:]:\n            cur = max(x, cur + x)\n            best = max(best, cur)\n        return best\n");
  await hold(page, 1_000);
  await page.getByRole("button", { name: "Nộp bài" }).click();
  // the header already says "Đã đạt" from earlier runs: wait for this submission's grading to finish instead
  await expect(page.getByText("Đang chấm bài nộp").first()).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("Đang chấm bài nộp")).toHaveCount(0, { timeout: 120_000 });
  await expect(page.getByText("Sai kết quả")).toHaveCount(0);
  await hold(page, 3_500);
});

/** A free plan owns one club: the learner's own, made on the first run and reused after. */
async function filmClub(page: Page, request: APIRequestContext) {
  const call = await api(page, request);
  const mine = (await (await call.get("/campus/clubs/mine")).json()) as { data: { clubs: { id: string; mine?: boolean }[] } };
  const kept = mine.data.clubs.find((c) => c.mine);
  if (kept) return kept.id;
  const made = await call.post("/campus/clubs", { title: "CLB học tối", subtitle: "Ôn bài cùng nhau mỗi tối", template: "study", privacy: "public" });
  expect(made.ok(), await made.text()).toBe(true);
  return ((await made.json()) as { data: { id: string } }).data.id;
}

test("F9 Campus: mở phiên học chung → bạn vào cùng → nhắn → ghim bài và mở bài học", async ({ page, browser, request }) => {
  const flat = () => localStorage.setItem("cinx.campus.view", "flat");
  await page.context().addInitScript(flat);
  await signIn(page, me.learners[4], me.password, { path: "/login" });
  const clubId = await filmClub(page, request);
  const panel = page.getByRole("button", { name: "Phiên đang mở" });
  await page.goto(`/campus?zone=${clubId}`);
  await expect(panel).toBeVisible({ timeout: 60_000 });
  await hold(page);

  const title = `Ôn React tối nay ${Date.now().toString(36).slice(-3)}`;
  await panel.click();
  await page.getByRole("button", { name: "Mở phiên" }).click();
  const form = page.getByRole("dialog");
  await form.getByLabel("Tên phiên").fill(title);
  await hold(page, 800);
  await form.getByRole("button", { name: "Mở phiên" }).click();
  await expect(page.getByText(title).first()).toBeVisible();
  await expect(page.getByText("1 người")).toBeVisible();

  // a friend joins from another browser (off camera)
  const other = await browser.newContext();
  try {
    await other.addInitScript(flat);
    const b = await other.newPage();
    await signIn(b, me.learners[5], me.password, { path: "/login" });
    await b.goto(`/campus?zone=${clubId}`);
    await expect(b.getByRole("button", { name: "Phiên đang mở" })).toBeVisible({ timeout: 60_000 });
    await b.getByRole("button", { name: "Phiên đang mở" }).click();
    await b.getByRole("button", { name: "Tham gia" }).first().click();
    await expect(page.getByText("2 người")).toBeVisible({ timeout: 30_000 });
    await hold(page);

    await page.getByPlaceholder("Nhắn trong phiên…").fill("Mình bắt đầu từ bài Route nhé!");
    await page.getByRole("tabpanel", { name: "Trò chuyện" }).getByRole("button", { name: "Gửi" }).click();
    await expect(b.getByText("Mình bắt đầu từ bài Route nhé!")).toBeVisible();
    await hold(page);

    // pins a lesson the learner holds and opens it inside the room
    const call = await api(page, request);
    const courses = ((await (await call.get("/learning/my-courses")).json()) as { data: { courseId: string }[] }).data;
    if (courses.length) {
      const courseId = courses[0].courseId;
      const outline = ((await (await call.get(`/courses/${courseId}/curriculum`)).json()) as { data: { sections: { lessons: { id: string; title: string }[] }[] } }).data;
      const lesson = outline.sections.flatMap((s) => s.lessons)[0];
      await page.getByRole("button", { name: "Rời phiên" }).first().click();
      await page.goto(`/learning/${courseId}?lessonId=${lesson.id}`);
      const entry = page.getByRole("link", { name: "Học cùng ở campus" }).or(page.getByRole("button", { name: "Học cùng ở campus" }));
      await hold(page, 1_000);
      await entry.click({ timeout: 30_000 });
      const viaMenu = page.getByRole("menuitem").and(page.locator(`a[href*="zone=${clubId}"]`));
      if (await viaMenu.isVisible().catch(() => false)) await viaMenu.click();
      await expect(page.getByText("Học cùng nhau").first()).toBeVisible({ timeout: 60_000 });
      await page.getByRole("tab", { name: /Bài học/ }).click();
      await expect(page.getByText(lesson.title).first()).toBeVisible();
      await hold(page, 1_000);
      await page.getByRole("button", { name: "Học bài này" }).click();
      await expect(page.frameLocator("iframe").getByText("Nội dung khoá").first()).toBeVisible({ timeout: 60_000 });
      await hold(page, 3_000);
      await page.getByRole("button", { name: "Đóng bài học" }).click();
    }
    await page.getByRole("button", { name: "Rời phiên" }).first().click().catch(() => undefined);
    await hold(page, 1_000);
  } finally {
    await other.close();
  }
});
