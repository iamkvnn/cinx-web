import { expect, test, type Page } from "@playwright/test";
import { ADMIN, ADMIN_WEB, API, INSTRUCTOR as STUDIO, LEARNER, PASSWORD, adminToken, client, enrolAdminTotp, forgetLogin, loginByApi, signIn, totpCode, unownedCourse, unique } from "./support";

// Needs a freshly seeded stack: the seed leaves three courses waiting for approval and this run approves the first, and the admin
// enrolment fails once the admin already has two-step verification. These belong to that first course.
const INSTRUCTOR = "nhung.vu@seed.example.com";
const COURSE = "Tiếng Hàn sơ cấp";

test.describe.serial("E2E-X the four main journeys: approval, voucher purchase, full course build, reject and resubmit", () => {
  let secret = "";

  let voucher = "";
  /** Sets one of the voucher form's date-time pickers (a custom calendar): today, or a day of this or the next month. */
  async function pickDate(page: Page, label: string, daysFromNow: number) {
    const picker = page.locator("div.space-y-2").filter({ has: page.getByText(label, { exact: true }) }).last();
    await picker.getByRole("button").first().click();
    await picker.getByRole("button", { name: "Hôm nay" }).click();
    if (daysFromNow > 0) {
      const target = new Date(Date.now() + daysFromNow * 86_400_000);
      if (target.getMonth() !== new Date().getMonth()) await picker.locator("button:has(svg.lucide-chevron-right)").first().click();
      const offset = (new Date(target.getFullYear(), target.getMonth(), 1).getDay() + 6) % 7;
      await picker.locator(".grid.grid-cols-7.text-sm button").nth(offset + target.getDate() - 1).click();
    }
    await picker.getByRole("button", { name: "Xác nhận" }).click();
  }
  /** The admin app's sign-in: password, then a code of the enrolled secret (a code is accepted once per 30 s step). */
  async function adminSession(page: Page) {
    await new Promise((resolve) => setTimeout(resolve, 30_500 - (Date.now() % 30_000)));
    await page.goto(`${ADMIN_WEB}/login`);
    await page.locator('input[type="email"]').fill(ADMIN);
    await page.locator('input[type="password"]').fill(PASSWORD);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await page.locator("#code").fill(totpCode(secret));
    await page.getByRole("button", { name: /Xác nhận|Đăng nhập|Tiếp tục/ }).click();
    await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  }
  test.beforeAll(async ({ playwright }) => {
    const request = await playwright.request.newContext();
    secret = await enrolAdminTotp(request);
    // a TOTP code is accepted once: wait for the next 30 s step so sign-in does not replay the one enrolment used
    await new Promise((resolve) => setTimeout(resolve, 30_500 - (Date.now() % 30_000)));
    await request.dispose();
  });

  test("the instructor sees the course waiting and a guest cannot find it", async ({ page, browser }) => {
    await signIn(page, INSTRUCTOR, "/instructor/courses");
    const row = page.getByRole("row").filter({ hasText: COURSE });
    await expect(row).toBeVisible();
    await expect(row).toContainText(/Chờ duyệt/);

    const guest = await browser.newPage();
    const list = await guest.request.get(`${API}/courses?query=${encodeURIComponent(COURSE)}`);
    expect(JSON.stringify(await list.json())).not.toContain(COURSE);
    await guest.close();
  });

  test("TC-ADM-01-01 TC-ADM-01-01.4 TC-ADM-03-01 the admin app sends a guest to sign in; the admin enters with password and a valid code, and approves it", async ({ page }) => {
    await page.goto(`${ADMIN_WEB}/courses`);
    await page.waitForURL(/\/login/);

    await page.locator('input[type="email"]').fill(ADMIN);
    await page.locator('input[type="password"]').fill(PASSWORD);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await page.locator("#code").fill("000000");
    await page.getByRole("button", { name: /Xác nhận|Đăng nhập|Tiếp tục/ }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page).toHaveURL(/\/login\/mfa/);

    await page.locator("#code").fill(totpCode(secret));
    await page.getByRole("button", { name: /Xác nhận|Đăng nhập|Tiếp tục/ }).click();
    await page.waitForURL((u) => !u.pathname.startsWith("/login"));

    await page.goto(`${ADMIN_WEB}/courses`);
    await page.getByPlaceholder(/Tìm kiếm khóa học/).fill(COURSE);
    const row = page.getByRole("row").filter({ hasText: COURSE });
    await expect(row).toContainText("Chờ duyệt");
    await row.getByRole("button").last().click();
    await page.getByRole("button", { name: "Phê duyệt" }).click();
    await expect(page.getByText(/đã được duyệt|thành công|Đã xuất bản|PUBLISHED/i).first()).toBeVisible();
  });

  test("a learner finds it in the catalog and the instructor sees it on sale", async ({ page, browser }) => {
    const learner = await browser.newPage();
    await learner.goto(`/courses?query=${encodeURIComponent(COURSE)}`);
    await expect(learner.locator('a[href^="/courses/"]').filter({ hasText: COURSE }).first()).toBeVisible();
    await learner.close();

    await signIn(page, INSTRUCTOR, "/instructor/courses");
    await expect(page.getByRole("row").filter({ hasText: COURSE })).toContainText(/Đang bán/);
    void unique;
  });

  test("TC-ADM-07-01 E2E-X-02 journey 3: the admin creates a voucher in the admin app and it is listed", async ({ page }) => {
    const code = `E2E${Date.now().toString(36).toUpperCase()}`;
    voucher = code;
    // the date pickers open below the dialog, so a taller window keeps them on screen
    await page.setViewportSize({ width: 1440, height: 1500 });
    await adminSession(page);
    await page.goto(`${ADMIN_WEB}/coupons`);
    await page.getByRole("button", { name: /Thêm mã mới/ }).click();
    await page.locator("#voucher-code").fill(code);
    await page.locator("#voucher-discount-value").fill("100");
    await page.locator("#voucher-max-discount").fill("10000000");
    await page.locator("#voucher-min-amount").fill("0");
    await page.locator("#voucher-total-limit").fill("5");
    await page.locator("#voucher-per-user").fill("1");
    await pickDate(page, "Hiệu lực từ", 0);
    await pickDate(page, "Hết hạn", 30);
    await page.locator('form button[type="submit"]').click();
    await expect(page.getByText(code).first()).toBeVisible();

    const token = await adminToken(page.context().request, secret);
    const listed = await client(page.context().request, token).get(`/vouchers/${code}`);
    expect(listed.ok()).toBeTruthy();
  });

  test("TC-COM-04-04 E2E-X-03 journey 1: a learner applies the voucher, the free order is paid at once and the course opens in the player", async ({ page, request }) => {
    expect(voucher, "journey 3 creates the voucher first").not.toBe("");
    const tokens = await signIn(page, LEARNER, "/cart");
    const api = client(request, tokens.accessToken);
    for (const i of ((await (await api.get("/cart")).json()) as { data: { courseId: string }[] }).data ?? []) await api.delete(`/cart/${i.courseId}`);
    const course = await unownedCourse(api);
    await api.post("/cart", { courseId: course.id });

    await page.goto("/cart");
    await page.getByRole("checkbox", { name: /Chọn tất cả/ }).check();
    await page.getByPlaceholder("Nhập mã giảm giá").fill(voucher);
    await page.getByRole("button", { name: "Áp dụng" }).click();
    await expect(page.getByText(voucher).first()).toBeVisible();

    // a 100% voucher leaves nothing to pay, so no gateway is involved: the order is PAID when it is created
    const order = await request.post(`${API}/orders`, {
      headers: { Authorization: `Bearer ${tokens.accessToken}`, "Idempotency-Key": `e2e-${Date.now()}` },
      data: { voucherCode: voucher },
    });
    expect(order.ok()).toBeTruthy();
    const placed = ((await order.json()) as { data: { status: string; totalAmount: number } }).data;
    expect(placed.status).toBe("PAID");
    expect(Number(placed.totalAmount)).toBe(0);

    await expect.poll(async () => (((await (await api.get("/enrollments")).json()) as { data: { courseId: string }[] }).data ?? [])
      .some((e) => e.courseId === course.id), { timeout: 45_000 }).toBeTruthy();
    await page.goto("/my-learning");
    await page.getByRole("tab", { name: /^Khoá học/ }).click();
    await expect(page.locator(`a[href^="/learning/${course.id}"]`).first()).toBeVisible();
    await page.goto(`/learning/${course.id}`);
    await expect(page.getByRole("navigation", { name: "Hành trình của khoá" })).toBeVisible();
  });

  test("TC-STU-01-02 E2E-X-04 journey 2: an instructor builds a course with every lesson type and the Studio shows what is still missing", async ({ page, request }) => {
    const tokens = await signIn(page, STUDIO, "/instructor/courses");
    const api = client(request, tokens.accessToken);
    const category = ((await (await api.get("/courses/categories")).json()) as { data: { id: string }[] | { content: { id: string }[] } }).data;
    const categoryId = (Array.isArray(category) ? category : category.content)[0].id;
    const title = unique("Khoá dựng đủ nội dung");

    const created = ((await (await api.post("/courses", { title, description: "Khoá do bộ kiểm thử dựng", categoryId, price: 199000, hasCertificate: false, isInSubscription: false })).json()) as { data: { id: string } }).data;
    const section = ((await (await api.post(`/courses/${created.id}/sections`, { title: "Chương 1", description: "Mở đầu", duration: 30 })).json()) as { data: { id: string } }).data;
    const lessonIds: Record<string, string> = {};
    for (const type of ["VIDEO", "ARTICLE", "QUIZ", "ASSIGNMENT", "LAB"]) {
      const res = await api.post(`/courses/${created.id}/sections/${section.id}/lessons`, { title: `Bài ${type}`, duration: 5, lessonType: type, isPreview: false });
      expect(res.ok(), `create ${type} lesson`).toBeTruthy();
      lessonIds[type] = ((await res.json()) as { data: { id: string } }).data.id;
    }
    const quiz = await api.post(`/courses/${created.id}/lessons/${lessonIds.QUIZ}/quizzes`, {
      numberOfQuestionPerQuizSession: 1, maxAttempt: 3, duration: 10, scoringMode: "HIGHEST",
      shuffleOptions: false, shuffleQuestions: false, isShowAnswersOnReview: true, isReviewAllowed: true,
      questions: [{ questionText: "1 + 1 = ?", questionType: "SINGLE_CHOICE", scoringMethod: "ALL_OR_NOTHING",
        options: [{ optionText: "2", isCorrect: true, optionOrder: 1 }, { optionText: "3", isCorrect: false, optionOrder: 2 }] }],
    });
    expect(quiz.ok(), "create quiz").toBeTruthy();
    const lab = await api.post(`/courses/${created.id}/lessons/${lessonIds.LAB}/lab`, { mode: "PROGRAM" });
    expect(lab.ok(), "create lab").toBeTruthy();

    const curriculum = ((await (await api.get(`/courses/${created.id}/draft/curriculum`)).json()) as { data: { sections?: { lessons: { lessonType: string }[] }[] } | { lessons: { lessonType: string }[] }[] }).data;
    const sections = Array.isArray(curriculum) ? curriculum : curriculum.sections ?? [];
    expect(sections.flatMap((s) => s.lessons).map((l) => l.lessonType).sort()).toEqual(["ARTICLE", "ASSIGNMENT", "LAB", "QUIZ", "VIDEO"]);

    const readiness = ((await (await api.get(`/courses/${created.id}/readiness`)).json()) as { data: { ready: boolean; problems: { code: string }[] } }).data;
    expect(readiness.ready).toBe(false);
    expect(readiness.problems.map((p) => p.code)).toContain("COVER_MISSING");

    await page.goto(`/instructor/courses/${created.id}`);
    await expect(page.getByRole("heading", { name: "Đang soạn" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Gửi duyệt" })).toBeVisible();
    const submit = await api.post(`/courses/${created.id}/submit`);
    expect(submit.status()).toBe(400);
  });

  test("TC-ADM-03-03 TC-STU-03-03 E2E-X-05 journey 4: a rejected course comes back to the instructor with the reason and is approved after resubmitting", async ({ page, request }) => {
    const admin = client(request, await adminToken(request, secret));
    const waiting = ((await (await admin.get("/admin/courses?publishStatus=WAITING_APPROVAL&size=10")).json()) as {
      data: { id: string; title: string; instructor?: { email?: string } }[] }).data;
    test.skip(waiting.length === 0 || !waiting[0].instructor?.email, "the seed has no second course waiting for approval with a readable instructor");
    const target = waiting[0];

    const reject = await admin.post(`/admin/courses/${target.id}/reject`, { reason: "Thiếu ảnh bìa, vui lòng bổ sung rồi gửi lại." });
    expect(reject.ok()).toBeTruthy();

    const mine = await loginByApi(request, target.instructor!.email!);
    const teacher = client(request, mine.accessToken);
    const reason = ((await (await teacher.get(`/courses/${target.id}/reject-reason`)).json()) as { data: { reason: string } }).data.reason;
    expect(reason).toContain("Thiếu ảnh bìa");
    await signIn(page, target.instructor!.email!, "/instructor/courses");
    await expect(page.getByRole("row").filter({ hasText: target.title })).toContainText("Cần sửa");

    const resubmit = await teacher.post(`/courses/${target.id}/submit`);
    expect(resubmit.ok()).toBeTruthy();
    await page.reload();
    await expect(page.getByRole("row").filter({ hasText: target.title })).toContainText(/Chờ duyệt/);

    expect((await admin.post(`/admin/courses/${target.id}/approve`)).ok()).toBeTruthy();
    const found = await request.get(`${API}/courses?query=${encodeURIComponent(target.title)}`);
    expect(JSON.stringify(await found.json())).toContain(target.title);
  });

  test("TC-ADM-05-01 E2E-ADM-02 the admin bans an account in the admin app, sign-in is refused, then unbans it", async ({ page, request }) => {
    const victim = await loginByApi(request, INSTRUCTOR);
    await adminSession(page);
    await page.goto(`${ADMIN_WEB}/users/${victim.user.id}`);
    await page.getByRole("button", { name: "Khóa tài khoản" }).click();
    await page.locator("#ban-details").fill("Kiểm thử E2E: khóa tạm tài khoản mẫu");
    await page.getByRole("dialog").getByRole("button", { name: "Khóa tài khoản" }).click();
    await expect(page.getByRole("button", { name: "Mở khóa tài khoản" })).toBeVisible();

    const refused = await request.post(`${API}/auth/login`, { data: { email: INSTRUCTOR, password: PASSWORD, client: "web", deviceName: "e2e" } });
    expect(refused.ok()).toBeFalsy();

    await page.getByRole("button", { name: "Mở khóa tài khoản" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Mở khóa", exact: true }).click();
    await expect(page.getByRole("button", { name: "Khóa tài khoản" })).toBeVisible();
    const again = await request.post(`${API}/auth/login`, { data: { email: INSTRUCTOR, password: PASSWORD, client: "web", deviceName: "e2e" } });
    expect(again.ok()).toBeTruthy();
    forgetLogin(INSTRUCTOR);
  });

  // Last on purpose: approving makes the seeded learner an instructor for the rest of this stack's life.
  test("TC-TEACH-01-01 TC-ADM-06-01 E2E-TEACH-02 a learner applies to teach, the admin approves, and the Studio opens for them", async ({ page, request }) => {
    const learner = await loginByApi(request, LEARNER);
    const profile = ((await (await client(request, learner.accessToken).get("/profiles/me")).json()) as { data: { instructorApplicationStatus?: string | null; roles?: string[] } }).data;
    test.skip((!!profile.instructorApplicationStatus && profile.instructorApplicationStatus !== "NONE") || (profile.roles ?? []).includes("INSTRUCTOR"), "the seeded learner already applied or teaches");

    await signIn(page, LEARNER, "/teach");
    await page.getByLabel("CV", { exact: true }).setInputFiles({ name: "cv.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 e2e") });
    await page.getByLabel("Giới thiệu bản thân").fill("Năm năm làm kỹ sư phần mềm, muốn chia sẻ kinh nghiệm cho người mới bắt đầu tại cinx.");
    await page.getByRole("button", { name: "Gửi đơn", exact: true }).click();
    await expect(page.getByText("Đơn đang chờ duyệt", { exact: true })).toBeVisible();

    const admin = client(request, await adminToken(request, secret));
    expect((await admin.post(`/instructor-applications/${learner.user.id}/approve`)).ok()).toBeTruthy();

    // the instructor role arrives by an event after the approval, and the cached token predates it
    await expect.poll(async () => {
      forgetLogin(LEARNER);
      return (await loginByApi(request, LEARNER)).user.roles.includes("INSTRUCTOR");
    }, { timeout: 45_000, intervals: [2_000] }).toBeTruthy();
    await signIn(page, LEARNER, "/instructor/courses");
    await expect(page).toHaveURL(/\/instructor\/courses/);
    await expect(page.getByRole("link", { name: "Tạo khoá học" }).first()).toBeVisible();
  });
});
