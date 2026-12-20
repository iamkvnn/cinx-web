import { expect, test } from "@playwright/test";
import { LEARNER, client, signIn } from "./support";

test("TC-LRN-03-01.1 E2E-LRN-01 an enrolled learner sees their courses and opens one in the player", async ({ page, request }) => {
  const tokens = await signIn(page, LEARNER, "/my-learning");
  const api = client(request, tokens.accessToken);
  const enrolled = ((await (await api.get("/enrollments")).json()) as { data: { courseId: string }[] }).data ?? [];
  expect(enrolled.length).toBeGreaterThan(0);

  await expect(page.locator('a[href^="/learning/"]').first()).toBeVisible();
  await page.goto(`/learning/${enrolled[0].courseId}`);
  await expect(page).toHaveURL(/\/learning\//);
  await expect(page.getByRole("navigation", { name: "Hành trình của khoá" })).toBeVisible();
});

test("TC-LRN-04-03.2 E2E-LRN-02 a learner not enrolled gets the preview lesson but not the other lessons' media", async ({ page, request }) => {
  const tokens = await signIn(page, LEARNER, "/my-learning");
  const api = client(request, tokens.accessToken);
  const owned = new Set((((await (await api.get("/enrollments")).json()) as { data: { courseId: string }[] }).data ?? []).map((e) => e.courseId));
  const res = (await (await api.get("/courses?size=40")).json()) as { data: { content?: { id: string }[] } | { id: string }[] };
  const list = Array.isArray(res.data) ? res.data : res.data.content ?? [];
  const other = list.find((c) => !owned.has(c.id))!;
  const curriculum = (await (await api.get(`/courses/${other.id}/curriculum`)).json()) as { data: { lessons: { id: string; isPreview: boolean; lessonType: string }[] }[] | { sections: { lessons: { id: string; isPreview: boolean; lessonType: string }[] }[] } };
  const sections = Array.isArray(curriculum.data) ? curriculum.data : curriculum.data.sections;
  const lessons = sections.flatMap((s) => s.lessons).filter((l) => l.lessonType === "VIDEO");

  const preview = lessons.find((l) => l.isPreview)!;
  const locked = lessons.find((l) => !l.isPreview)!;
  expect((await api.get(`/courses/${other.id}/lessons/${preview.id}/videos`)).status()).toBe(200);
  expect((await api.get(`/courses/${other.id}/lessons/${locked.id}/videos`)).status()).not.toBe(200);
});
