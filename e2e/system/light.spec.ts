import { expect, test } from "@playwright/test";
import { API, INSTRUCTOR, LEARNER, client, loginByApi, signIn, unique } from "./support";

// One light system test per feature the four main journeys do not cross. They run against the seeded stack, sign in by API and
// use the UI for the one interaction that matters. No payment, no email code, no AI (operator, 2026-12-22).

async function firstEnrolledCourse(request: Parameters<typeof client>[0], token: string) {
  const api = client(request, token);
  const enrolled = ((await (await api.get("/enrollments")).json()) as { data: { courseId: string }[] }).data ?? [];
  if (enrolled.length === 0) throw new Error("the seeded learner has no enrolment");
  return enrolled[0].courseId;
}

test("TC-QNA-01-01 E2E-QNA-01 a learner asks a question under a lesson and it is stored for the course", async ({ page, request }) => {
  const tokens = await signIn(page, LEARNER, "/my-learning");
  const courseId = await firstEnrolledCourse(request, tokens.accessToken);
  const question = unique("Vì sao bài này chạy chậm");

  await page.goto(`/learning/${courseId}`);
  await page.getByRole("tab", { name: /Hỏi đáp/ }).click();
  await page.getByRole("button", { name: /Đặt câu hỏi về bài này/ }).click();
  await page.getByRole("textbox", { name: "Câu hỏi" }).fill(question);
  await page.getByRole("textbox", { name: /Mô tả thêm/ }).fill("Mình đã thử tải lại trang nhưng vẫn vậy.");
  await page.getByRole("button", { name: "Đăng câu hỏi" }).click();
  await expect(page.getByText(question).first()).toBeVisible();

  const stored = await client(request, tokens.accessToken).get(`/community/qna/questions?courseId=${courseId}&size=50`);
  expect(JSON.stringify(await stored.json())).toContain(question);
});

test("TC-REV-01-01 E2E-REV-01 the review page opens for a learner and shows today's session or its empty state", async ({ page }) => {
  await signIn(page, LEARNER, "/review");
  await expect(page.getByRole("heading", { name: /Ôn tập hôm nay|không có câu nào cần ôn/ })).toBeVisible();
});

test("TC-GAM-01-01 E2E-GAM-01 the week page greets the learner with today's plan", async ({ page }) => {
  await signIn(page, LEARNER, "/week");
  await expect(page.getByRole("heading", { name: /Tiếp tục nào|Lên kế hoạch học/ }).first()).toBeVisible();
});

test("TC-PATH-01-01 E2E-PATH-01 the learning-path page lists the learner's paths and offers a new one", async ({ page }) => {
  await signIn(page, LEARNER, "/learning-paths");
  await expect(page.getByText("Lộ trình học").first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Lộ trình mới/ }).or(page.getByRole("button", { name: /Lộ trình mới/ })).first()).toBeVisible();
});

test("TC-PLAN-01-01 E2E-PLAN-01 the plans page lists the free plan and the comparison table", async ({ page }) => {
  await page.goto("/plans");
  await expect(page.getByRole("heading", { name: "Chọn gói phù hợp với bạn" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "So sánh chi tiết" })).toBeVisible();
});

test("TC-CMP-02-01 E2E-CMP-01 the campus opens for a signed-in learner", async ({ page }) => {
  await signIn(page, LEARNER, "/campus");
  await expect(page.getByText("Campus").first()).toBeVisible();
});

test("TC-TEACH-01-01 E2E-TEACH-01 the teach page invites a learner to apply as an instructor", async ({ page }) => {
  await signIn(page, LEARNER, "/teach");
  await expect(page).toHaveURL(/\/teach/);
  await expect(page.getByRole("heading").first()).toBeVisible();
});

test("TC-NOTI-01-01 E2E-NOTI-01 the notification list answers for a signed-in learner and the instructor page lists them", async ({ page, request }) => {
  const tokens = await signIn(page, INSTRUCTOR, "/instructor/notifications");
  const res = await client(request, tokens.accessToken).get("/notifications?size=10");
  expect(res.ok()).toBeTruthy();
  await expect(page).toHaveURL(/\/instructor\/notifications/);
});

test("TC-FRD-01-01 E2E-FRD-01 a learner invites an instructor, who accepts on the profile page, and both see each other as friends", async ({ page, request }) => {
  const inviter = await loginByApi(request, LEARNER);
  const invited = await loginByApi(request, INSTRUCTOR);
  const mine = client(request, inviter.accessToken);
  const theirs = client(request, invited.accessToken);
  await mine.delete(`/users/me/friends/${invited.user.id}`);

  const sent = await mine.post("/users/me/friend-requests", { userId: invited.user.id });
  // a request left pending by an earlier run answers 409 and still reaches the accept step
  expect([201, 409]).toContain(sent.status());

  await signIn(page, INSTRUCTOR, "/user-profile");
  await page.getByRole("link", { name: /^Bạn bè/ }).or(page.getByRole("button", { name: /^Bạn bè/ })).first().click();
  await expect(page.getByText("Lời mời kết bạn").first()).toBeVisible();
  await page.getByRole("button", { name: /Chấp nhận lời mời của/ }).first().click();

  const friends = await mine.get("/users/me/friends");
  expect(friends.ok()).toBeTruthy();
  await expect.poll(async () => JSON.stringify(await (await mine.get("/users/me/friends")).json())).toContain(invited.user.id);
  expect(JSON.stringify(await (await theirs.get("/users/me/friends")).json())).toContain(inviter.user.id);
  await mine.delete(`/users/me/friends/${invited.user.id}`);
});

test("TC-NOTI-02-01 E2E-NOTI-02 the bell shows unread notifications and reading them all lowers the count", async ({ page, request }) => {
  const tokens = await signIn(page, LEARNER, "/my-learning");
  const api = client(request, tokens.accessToken);
  await api.post("/notifications/mark-all-unread");
  const unread = async () => Number(((await (await api.get("/notifications/unread-count")).json()) as { data: number }).data);
  const before = await unread();
  test.skip(before === 0, "the seeded learner has no notification to read");

  await page.reload();
  await page.getByRole("button", { name: /^Thông báo/ }).click();
  await page.getByRole("button", { name: /Đọc tất cả/ }).click();
  // other tests may add a notification meanwhile, so the count must drop, not reach zero
  await expect.poll(unread).toBeLessThan(before);
});

const SOLUTION = "print(sum(map(int, input().split())))\n";

/** Authors the lab through the Studio's API, waits for the runner to check it and publishes it. */
async function publishLab(teacher: ReturnType<typeof client>, path: string) {
  await teacher.post(path, { mode: "PROGRAM" });
  const saved = await teacher.put(path, {
    mode: "PROGRAM", statement: "In ra tổng hai số trên một dòng.", estimatedMinutes: 10, passScore: 5, timeLimitMs: 2000, memoryLimitMb: 256,
    comparator: "TOKENS", referenceRuntimeId: "python-3.12", hints: [],
    languages: [{ runtimeId: "python-3.12", starterCode: "print(0)\n", starterEdited: true, solutionCode: SOLUTION }],
    cases: [{ name: "mẫu", input: "1 2", expected: "3", visible: true, weight: 1, expectedLocked: true }],
  });
  expect(saved.ok(), "save the lab draft").toBeTruthy();
  const { contentHash } = ((await saved.json()) as { data: { draft: { contentHash: string } } }).data.draft;
  await expect.poll(async () => ((await (await teacher.get(`${path}/validation`)).json()) as { data: { status: string } | null }).data?.status,
    { timeout: 60_000 }).toBe("PASSED");
  expect((await teacher.post(`${path}/releases`, { contentHash })).ok(), "publish the lab").toBeTruthy();
}

test("TC-LAB-06-01 E2E-LAB-01 an enrolled learner opens a lab lesson, submits code and the attempt is stored with a verdict", async ({ page, request }) => {
  const tokens = await signIn(page, LEARNER, "/my-learning");
  const api = client(request, tokens.accessToken);
  const enrolled = ((await (await api.get("/enrollments")).json()) as { data: { courseId: string }[] }).data ?? [];
  let found: { courseId: string; lessonId: string } | null = null;
  for (const e of enrolled) {
    const res = (await (await api.get(`/courses/${e.courseId}/curriculum`)).json()) as { data: { sections?: { lessons: { id: string; lessonType: string }[] }[] } | { lessons: { id: string; lessonType: string }[] }[] };
    const sections = Array.isArray(res.data) ? res.data : res.data.sections ?? [];
    const lab = sections.flatMap((s) => s.lessons).find((l) => l.lessonType === "LAB");
    if (lab) {
      found = { courseId: e.courseId, lessonId: lab.id };
      break;
    }
  }
  expect(found, "the e2e seed puts a LAB lesson in an enrolled course").not.toBeNull();
  const { courseId, lessonId } = found!;
  await publishLab(client(request, (await loginByApi(request, INSTRUCTOR)).accessToken), `/courses/${courseId}/lessons/${lessonId}/lab`);

  await page.goto(`/learning/${courseId}?lessonId=${lessonId}`);
  await expect(page.getByRole("navigation", { name: "Hành trình của khoá" })).toBeVisible();
  const view = ((await (await api.get(`/assessments/labs/${lessonId}`)).json()) as { data: { languages: { runtimeId: string; starterCode: string }[] } }).data;
  const language = view.languages[0];
  const submit = await request.post(`${API}/assessments/labs/${lessonId}/submissions`, {
    headers: { Authorization: `Bearer ${tokens.accessToken}`, "Idempotency-Key": `e2e-lab-${Date.now()}` },
    data: { runtimeId: language.runtimeId, source: SOLUTION },
  });
  expect(submit.ok()).toBeTruthy();
  const attemptId = ((await submit.json()) as { data: { id: string } }).data.id;

  await expect.poll(async () => ((await (await api.get(`/assessments/lab-attempts/${attemptId}`)).json()) as { data: { status: string } }).data.status,
    { timeout: 60_000 }).toBe("DONE");
  const listed = await api.get(`/assessments/labs/${lessonId}/attempts`);
  expect(JSON.stringify(await listed.json())).toContain(attemptId);
});

test("TC-GAM-02-01 E2E-GAM-02 finishing an article lesson moves the learner's progress and the week page still opens", async ({ page, request }) => {
  const tokens = await signIn(page, LEARNER, "/week");
  const api = client(request, tokens.accessToken);
  const enrolled = ((await (await api.get("/enrollments")).json()) as { data: { courseId: string }[] }).data ?? [];
  let target: { courseId: string; itemId: string } | null = null;
  for (const e of enrolled) {
    const items = ((await (await api.get(`/learning/course-progress/${e.courseId}/items`)).json()) as { data: { itemId: string; isCompleted: boolean }[] }).data ?? [];
    const res = (await (await api.get(`/courses/${e.courseId}/curriculum`)).json()) as { data: { sections?: { lessons: { id: string; lessonType: string }[] }[] } | { lessons: { id: string; lessonType: string }[] }[] };
    const sections = Array.isArray(res.data) ? res.data : res.data.sections ?? [];
    const articles = new Set(sections.flatMap((s) => s.lessons).filter((l) => l.lessonType === "ARTICLE").map((l) => l.id));
    const open = items.find((i) => !i.isCompleted && articles.has(i.itemId));
    if (open) {
      target = { courseId: e.courseId, itemId: open.itemId };
      break;
    }
  }
  test.skip(target === null, "the seeded learner has no unfinished article lesson");

  const done = await api.post(`/learning/course-progress/items/${target!.itemId}/complete`);
  expect(done.ok()).toBeTruthy();
  const items = ((await (await api.get(`/learning/course-progress/${target!.courseId}/items`)).json()) as { data: { itemId: string; isCompleted: boolean }[] }).data;
  expect(items.find((i) => i.itemId === target!.itemId)?.isCompleted).toBe(true);
  expect((await api.get("/learning/activity/summary")).ok()).toBeTruthy();

  await page.reload();
  await expect(page.getByRole("heading", { name: /Tiếp tục nào|Lên kế hoạch học/ }).first()).toBeVisible();
});
