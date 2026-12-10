import { expect as pwExpect, type APIRequestContext, type Page } from "@playwright/test";
import { WEB, api, signIn, unique } from "../support/live";
import { archiveCourse, instructorPage, me, rememberAdmin, submitCourseAsInstructor, test } from "./agent5.helpers";

const expect = pwExpect;
const dialog = (page: Page) => page.getByRole("dialog");

/** Types the code in the page filter and walks the (unsorted) pages until the coupon's row shows. */
async function findCoupon(page: Page, code: string) {
  await page.getByPlaceholder("Lọc theo mã trên trang này...").fill(code);
  const row = page.getByRole("row", { name: new RegExp(code) });
  const next = page.getByRole("button", { name: "Sau" });
  for (let i = 0; i < 30; i++) {
    if (await row.waitFor({ timeout: 3000 }).then(() => true, () => false)) return row;
    if (!(await next.isEnabled())) break;
    await next.click();
  }
  throw new Error(`coupon ${code} not found on any page`);
}

async function categoryNames(page: Page, request: APIRequestContext) {
  const gw = await api(page, request, "cinx-admin");
  return ((await (await gw.get("/courses/categories")).json()).data as { name: string }[]).map((c) => c.name);
}

test.describe("admin", () => {
  test("AD-01 platform admin signs in with OTP; a learner sees Forbidden", async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await signIn(page, me.admin, me.password, { app: "admin" });
    await expect(page.getByRole("heading", { name: "Tài khoản không có quyền quản trị" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: /Khóa học/ }).first()).toBeVisible();
    rememberAdmin(await context.storageState());
    await context.close();

    const learnerCtx = await browser.newContext();
    const learner = await learnerCtx.newPage();
    // Keycloak asks every admin-app sign-in for OTP (enrolled on the first one), then the app refuses a non-operator.
    await signIn(learner, me.learners[0], me.password, { app: "admin" });
    await expect(learner.getByRole("heading", { name: "Tài khoản không có quyền quản trị" })).toBeVisible({ timeout: 30_000 });
    await expect(learner.getByText(me.learners[0])).toBeVisible();
    await learnerCtx.close();
  });

  test("AD-02 approving a submitted course publishes it", async ({ admin, browser, request }) => {
    const instructor = await instructorPage(browser, me.instructors[0]);
    const course = await submitCourseAsInstructor(instructor.page, request, unique("Khóa duyệt"));

    await admin.goto("/courses");
    await admin.getByPlaceholder("Tìm kiếm khóa học...").fill(course.title);
    await admin.getByRole("row", { name: new RegExp(course.title) }).click();
    await admin.waitForURL(new RegExp(`/courses/${course.id}`));
    await admin.getByRole("button", { name: "Phê duyệt" }).click();
    await admin.waitForURL((url) => url.pathname === "/courses");

    // The outcome on the web side: the public course page now shows it.
    const learner = await browser.newContext();
    const web = await learner.newPage();
    await web.goto(`${WEB}/courses/${course.id}`);
    await expect(web.getByRole("heading", { name: course.title }).first()).toBeVisible();
    const mine = await (await (await api(instructor.page, request)).get(`/courses/${course.id}`)).json();
    expect(mine.data.publishStatus).toBe("PUBLISHED");
    await learner.close();
    await archiveCourse(instructor.page, request, course.id);
    await instructor.context.close();
  });

  test("AD-03 rejecting with a reason sends the course back to the instructor", async ({ admin, browser, request }) => {
    const instructor = await instructorPage(browser, me.instructors[1]);
    const course = await submitCourseAsInstructor(instructor.page, request, unique("Khóa trả"));
    const reason = unique("Cần bổ sung nội dung");

    await admin.goto("/courses");
    await admin.getByPlaceholder("Tìm kiếm khóa học...").fill(course.title);
    await admin.getByRole("row", { name: new RegExp(course.title) }).click();
    await admin.waitForURL(new RegExp(`/courses/${course.id}`));
    await admin.getByRole("button", { name: "Từ chối", exact: true }).click();
    await dialog(admin).getByLabel(/Lời nhắn chung/).fill(reason);
    await dialog(admin).getByRole("button", { name: "Xác nhận từ chối" }).click();
    await admin.waitForURL((url) => url.pathname === "/courses");

    // The instructor's side: the course is rejected and the reason travels with it.
    const gw = await api(instructor.page, request);
    await expect.poll(async () => (await (await gw.get(`/courses/${course.id}/draft`)).json()).data.publishStatus).toBe("REJECTED");
    const notes = await (await gw.get(`/courses/${course.id}/review-notes`)).json();
    expect(notes.data.reason).toBe(reason);
    await instructor.page.goto(`${WEB}/instructor/courses/${course.id}/work`);
    await expect(instructor.page.getByText(reason)).toBeVisible();
    await instructor.context.close();
  });

  test("AD-04 a learner can be found, locked and unlocked", async ({ admin }) => {
    const email = me.learners[19];
    const lock = admin.getByRole("button", { name: "Khóa tài khoản", exact: true });
    const unlock = admin.getByRole("button", { name: "Mở khóa tài khoản" });
    const loaded = lock.or(unlock);
    const unlockAccount = async () => {
      await unlock.click();
      await dialog(admin).getByRole("button", { name: "Mở khóa", exact: true }).click();
      await expect(lock).toBeVisible();
    };

    await admin.goto("/users");
    await admin.getByPlaceholder("Tìm kiếm học viên...").fill(email);
    await admin.getByRole("row", { name: new RegExp(email.replace(".", "\\.")) }).click();
    await admin.waitForURL(/\/users\/[^/]+$/);
    const detail = admin.url();
    await expect(loaded).toBeVisible();
    await expect(admin.getByText(email).first()).toBeVisible();
    if (await unlock.isVisible()) await unlockAccount();

    try {
      await lock.click();
      await dialog(admin).getByLabel(/Chi tiết vi phạm/).fill("e2e: kiểm tra khóa tài khoản");
      await dialog(admin).getByRole("button", { name: "Khóa tài khoản", exact: true }).click();
      await expect(admin.getByText("Đã khóa", { exact: true })).toBeVisible();
      await admin.goto(detail);
      await expect(admin.getByText("Đã khóa", { exact: true })).toBeVisible();
    } finally {
      await admin.goto(detail);
      await expect(loaded).toBeVisible();
      if (await unlock.isVisible()) await unlockAccount();
    }
    await expect(admin.getByText("Hoạt động", { exact: true })).toBeVisible();
    await admin.goto(detail);
    await expect(lock).toBeVisible();
  });

  test("AD-05 instructors list and detail", async ({ admin }) => {
    const email = me.instructors[2];
    await admin.goto("/instructors");
    await admin.getByPlaceholder("Tìm kiếm giảng viên...").fill(email);
    await admin.getByRole("row", { name: new RegExp(email.replace(".", "\\.")) }).click();
    await admin.waitForURL(/\/instructors\/[^/]+$/);
    await expect(admin.getByText(email).first()).toBeVisible();
    await expect(admin.getByRole("tab", { name: "Khóa học của Giảng viên" })).toBeVisible({ timeout: 45_000 });
    await expect(admin.getByText("Danh sách khóa học")).toBeVisible();
    await admin.getByRole("tab", { name: "Phân tích Doanh thu" }).click();
    await expect(admin.getByText("Biểu đồ Doanh thu (12 tháng gần nhất)")).toBeVisible();
  });

  test("AD-06 categories: create and rename a test category", async ({ admin, request }) => {
    const name = unique("Danh mục");
    const renamed = unique("Danh mục đổi tên");
    await admin.goto("/categories");
    await admin.getByRole("button", { name: "Thêm danh mục" }).click();
    await dialog(admin).getByPlaceholder("Nhập tên danh mục...").fill(name);
    await dialog(admin).getByRole("button", { name: "Lưu lại" }).click();
    await expect(dialog(admin)).toBeHidden();
    await admin.getByPlaceholder("Tìm kiếm danh mục...").fill(name);
    const row = admin.getByRole("row", { name: new RegExp(name) });
    await expect(row).toBeVisible();

    await row.getByRole("button").first().click();
    await dialog(admin).getByRole("textbox").fill(renamed);
    await dialog(admin).getByRole("button", { name: "Cập nhật" }).click();
    await expect(dialog(admin)).toBeHidden();
    await admin.reload();
    await admin.getByPlaceholder("Tìm kiếm danh mục...").fill(renamed);
    await expect(admin.getByRole("row", { name: new RegExp(renamed) })).toBeVisible();
    const names = await categoryNames(admin, request);
    expect(names).toContain(renamed);
    expect(names).not.toContain(name);
  });

  test("AD-06 categories: delete a test category", async ({ admin, request }) => {
    const name = unique("Danh mục xoá");
    await admin.goto("/categories");
    await admin.getByRole("button", { name: "Thêm danh mục" }).click();
    await dialog(admin).getByPlaceholder("Nhập tên danh mục...").fill(name);
    await dialog(admin).getByRole("button", { name: "Lưu lại" }).click();
    await expect(dialog(admin)).toBeHidden();
    await admin.getByPlaceholder("Tìm kiếm danh mục...").fill(name);
    const row = admin.getByRole("row", { name: new RegExp(name) });
    await expect(row).toBeVisible();
    admin.once("dialog", (d) => void d.accept());
    await row.getByRole("button").last().click();
    await expect(admin.getByText("Đã xoá danh mục")).toBeVisible();
    expect(await categoryNames(admin, request)).not.toContain(name);

    // a seeded category that still has courses is refused, and stays
    await admin.getByPlaceholder("Tìm kiếm danh mục...").fill("Lập trình Web");
    const used = admin.getByRole("row", { name: /Lập trình Web/ }).first();
    admin.once("dialog", (d) => void d.accept());
    await used.getByRole("button").last().click();
    await expect(admin.getByText("Danh mục đang được dùng")).toBeVisible();
    expect(await categoryNames(admin, request)).toContain("Lập trình Web");
  });

  test("AD-07 coupons: create, edit and deactivate a test coupon", async ({ admin }) => {
    const code = `E2E${Date.now().toString(36)}`.toUpperCase();
    // the date picker's popover opens below the dialog's fields
    await admin.setViewportSize({ width: 1440, height: 1500 });
    await admin.goto("/coupons");
    await admin.getByRole("button", { name: "Thêm mã mới" }).click();
    const form = dialog(admin);
    await form.getByPlaceholder("VD: SUMMER20").fill(code);
    await form.locator("label", { hasText: "Mức giảm (%)" }).locator("xpath=following-sibling::input").fill("10");
    await form.getByPlaceholder("VD: 200000").fill("50000");
    // validity: from now, to the 15th of next month
    await form.getByRole("button", { name: /Chọn ngày & giờ/ }).first().click();
    await form.getByRole("button", { name: "Hôm nay" }).click();
    await form.getByRole("button", { name: "Xác nhận" }).click();
    await form.getByRole("button", { name: /Chọn ngày & giờ/ }).click();
    await form.getByRole("button", { name: "Hôm nay" }).click();
    await form.locator("button:has(svg.lucide-chevron-right)").click();
    await form.getByRole("button", { name: "15", exact: true }).first().click();
    await form.getByRole("button", { name: "Xác nhận" }).click();
    await form.getByRole("button", { name: "Lưu lại" }).click();
    await expect(form).toBeHidden();

    const row = await findCoupon(admin, code);
    await expect(row).toContainText("10%");

    await row.getByRole("button", { name: `Sửa ${code}` }).click();
    await form.locator("label", { hasText: "Mức giảm (%)" }).locator("xpath=following-sibling::input").fill("15");
    await form.getByRole("button", { name: "Cập nhật" }).click();
    await expect(form).toBeHidden();
    await expect(row).toContainText("15%");

    const toggle = row.getByRole("switch", { name: `Bật mã ${code}` });
    await expect(toggle).toBeChecked();
    await toggle.click();
    await expect(toggle).not.toBeChecked();
    await admin.reload();
    const again = await findCoupon(admin, code);
    await expect(again.getByRole("switch", { name: `Bật mã ${code}` })).not.toBeChecked();
    await expect(again).toContainText("15%");
  });

  test("AD-08 policies: create a draft and publish a version", async ({ admin, browser }) => {
    const title = unique("Chính sách");
    const slug = `e2e-${Date.now().toString(36)}`;
    await admin.goto("/policies");
    await admin.getByRole("button", { name: "Thêm chính sách" }).click();
    const form = dialog(admin);
    await form.getByPlaceholder("vi-du: dieu-khoan-su-dung").fill(slug);
    await form.getByPlaceholder("Tiêu đề chính sách...").fill(title);
    await form.getByPlaceholder("Mô tả tóm tắt ngắn gọn về chính sách này...").fill("Bản nháp do e2e tạo.");
    await form.getByRole("button", { name: "Thêm mục" }).click();
    await form.getByPlaceholder("Nhập tiêu đề mục (ví dụ: 1. Quyền lợi)").fill("1. Phạm vi");
    await form.getByPlaceholder("Nhập nội dung dưới dạng markdown...").fill("Nội dung kiểm thử của e2e.");
    await form.getByRole("button", { name: "Tạo bản nháp" }).click();
    await expect(form).toBeHidden();

    await admin.getByPlaceholder("Tìm kiếm chính sách...").fill(title);
    const row = admin.getByRole("row", { name: new RegExp(title) });
    await expect(row).toContainText("Bản nháp");
    const web = await browser.newContext();
    const reader = await web.newPage();
    expect((await reader.request.get(`http://localhost:9095/api/v1/policies/${slug}`)).status()).toBe(404);

    await row.getByRole("button", { name: "Đăng tải" }).click();
    await expect(row).toContainText("Công khai");
    await reader.goto(`${WEB}/policies/${slug}`);
    await expect(reader.getByText(title).first()).toBeVisible();

    // leave nothing public behind
    await row.getByRole("button", { name: "Lưu trữ" }).click();
    await expect(row).toContainText("Lưu trữ");
    await web.close();
  });

  test("AD-09 featured path, daily quiz and owl skin: change one test item each", async ({ admin, browser, request }) => {
    // setup: a published course of this test's own for the path (approved through the gateway, like the admin button does)
    const instructor = await instructorPage(browser, me.instructors[3]);
    const course = await submitCourseAsInstructor(instructor.page, request, unique("Khóa nổi bật"));
    try {
      await admin.goto("/");
      const approve = await (await api(admin, request, "cinx-admin")).post(`/admin/courses/${course.id}/approve`);
      expect(approve.status(), await approve.text()).toBe(200);

      // featured: a learning path with that course
      const pathName = unique("Lộ trình");
      await admin.goto("/featured");
      await admin.getByRole("button", { name: "Thêm lộ trình" }).click();
      const form = dialog(admin);
      await form.getByLabel("Tên lộ trình").fill(pathName);
      await form.getByLabel("Tên nghề hiển thị").fill("Tester e2e");
      await form.getByPlaceholder("Tìm khoá học đã xuất bản...").fill(course.title);
      await form.getByText(course.title, { exact: true }).locator("xpath=../..").getByRole("button", { name: /Thêm/ }).click();
      await expect(form.getByRole("button", { name: "Bỏ khoá" })).toBeVisible();
      await form.getByRole("button", { name: "Lưu lộ trình" }).click();
      await expect(form).toBeHidden();
      const item = admin.getByRole("listitem").filter({ hasText: pathName });
      await expect(item).toContainText("1 khoá");
      const visible = item.getByRole("switch", { name: "Hiển thị" });
      await expect(visible).toBeChecked();
      await visible.click();
      await expect(visible).not.toBeChecked();
      await admin.reload();
      await expect(admin.getByRole("listitem").filter({ hasText: pathName }).getByRole("switch", { name: "Hiển thị" })).not.toBeChecked();
      admin.once("dialog", (d) => void d.accept());
      await admin.getByRole("listitem").filter({ hasText: pathName }).getByRole("button", { name: "Xoá" }).click();
      await expect(admin.getByRole("listitem").filter({ hasText: pathName })).toHaveCount(0);

      // daily quiz: added switched off so it never reaches the guest home page
      const prompt = unique("Câu hỏi");
      await admin.goto("/daily-quiz");
      await admin.getByRole("button", { name: "Thêm câu đố" }).click();
      const quiz = dialog(admin);
      await quiz.getByLabel("Chủ đề").fill("E2E");
      await quiz.getByLabel("Câu hỏi").fill(prompt);
      for (const [index, text] of ["một", "hai", "ba", "bốn"].entries()) {
        await quiz.getByRole("textbox").nth(2 + index + 1).fill(text);
      }
      await quiz.getByLabel(/Giải thích/).fill("Giải thích của e2e.");
      await quiz.getByRole("switch").click();
      await quiz.getByRole("button", { name: "Lưu câu đố" }).click();
      await expect(quiz).toBeHidden();
      const row = admin.getByRole("listitem").filter({ hasText: prompt });
      await expect(row).toContainText("Đang tắt");
      await row.getByRole("button", { name: "Sửa" }).click();
      const edited = unique("Câu hỏi sửa");
      await quiz.getByLabel("Câu hỏi").fill(edited);
      await quiz.getByRole("button", { name: "Lưu câu đố" }).click();
      await expect(quiz).toBeHidden();
      await admin.reload();
      const after = admin.getByRole("listitem").filter({ hasText: edited });
      await expect(after).toBeVisible();
      admin.once("dialog", (d) => void d.accept());
      await after.getByRole("button", { name: "Xoá" }).click();
      await expect(after).toHaveCount(0);
    } finally {
      await archiveCourse(instructor.page, request, course.id);
      await instructor.context.close();
    }

    // owl skins: the catalogue is seeded (items ship with a web release), so one item is switched off and back on
    await admin.goto("/owl-skins");
    const skin = admin.getByRole("switch", { name: /^Hiển thị / }).last();
    await expect(skin).toBeVisible();
    const wasOn = await skin.isChecked();
    try {
      await skin.click();
      await expect(skin).toBeChecked({ checked: !wasOn });
      await admin.reload();
      await expect(admin.getByRole("switch", { name: /^Hiển thị / }).last()).toBeChecked({ checked: !wasOn });
    } finally {
      const last = admin.getByRole("switch", { name: /^Hiển thị / }).last();
      if ((await last.isChecked()) !== wasOn) await last.click();
      await expect(last).toBeChecked({ checked: wasOn });
    }
  });

  async function openWithoutErrors(admin: Page, pages: [string, string][]) {
    const problems: string[] = [];
    admin.on("response", (r) => {
      if (r.url().startsWith("http://localhost:9095/") && r.status() >= 400) problems.push(`${r.status()} ${r.request().method()} ${new URL(r.url()).pathname}`);
    });
    admin.on("pageerror", (e) => problems.push(`pageerror ${e.message}`));
    for (const [path, heading] of pages) {
      await admin.goto(path);
      await expect(admin.getByRole("heading", { name: heading, exact: true })).toBeVisible();
      await expect(admin.getByRole("heading", { name: "Tài khoản không có quyền quản trị" })).toHaveCount(0);
      await admin.waitForLoadState("networkidle");
    }
    expect(problems).toEqual([]);
  }

  test("AD-10 reports, experiments, funnels and notifications open without errors", async ({ admin }) => {
    await openWithoutErrors(admin, [
      ["/reports", "Xử lý Báo cáo Vi phạm"],
      ["/experiments", "Thí nghiệm"],
      ["/funnels", "Phễu"],
      ["/notifications", "Thông báo"],
    ]);
  });

  test("AD-10 AI reports opens without errors", async ({ admin }) => {
    test.fail(true, "GET /api/v1/assistant/admin/answer-reports answers 500 INTERNAL_ERROR; the page shows a 'Lỗi máy chủ' toast");
    await openWithoutErrors(admin, [["/ai-reports", "Báo sai từ AI"]]);
  });
});
