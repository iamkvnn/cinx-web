import { expect, test, type Page } from "@playwright/test";
import { WEB, api } from "../support/live";
import { answerGoalQuestions, freshAccount, registerFresh } from "./agent1.helpers";

/** O-01…O-03: a freshly registered account walks the onboarding (a seeded learner already has a profile). */

const agree = (page: Page) => page.getByRole("checkbox", { name: /Tôi đồng ý/ });

async function reachApp(page: Page) {
  await page.waitForURL((url) => url.origin === WEB && url.pathname !== "/onboarding", { timeout: 45_000 });
  await expect(page.getByRole("link", { name: "Học tập", exact: true }).or(page.getByRole("link", { name: "Học tập của tôi" })).first()).toBeVisible();
}

test("O-01 a new account completes name, four questions, topics, agreement → profile saved, Học tập opens", async ({ page, request }) => {
  const who = await registerFresh(page, freshAccount("o01"));
  const name = `${who.name} O01`;

  await page.getByLabel("Họ và tên").fill(name);
  await page.getByRole("button", { name: "Tiếp tục" }).click();
  await answerGoalQuestions(page);

  const topics = page.getByRole("group", { name: "Chủ đề quan tâm" }).getByRole("button");
  await topics.nth(0).click();
  await topics.nth(1).click();
  await expect(topics.nth(0)).toHaveAttribute("aria-pressed", "true");

  // the finish waits for the agreement
  await agree(page).check();
  await page.getByRole("button", { name: "Hoàn tất" }).click();
  await reachApp(page);

  const client = await api(page, request);
  const me = await (await client.get("/profiles/me")).json();
  expect(me.data.name).toBe(name);
  expect(me.data.email).toBe(who.email);
  const learning = await (await client.get("/profiles/me/learning-profile")).json();
  expect(learning.data).toMatchObject({ goal: "CAREER_START", level: "BEGINNER", contentLanguage: "VI" });
  expect(learning.data.minutesPerDay).toBeGreaterThan(0);

  // saved for good: a reload opens the app, not the onboarding again
  await page.goto(WEB + "/my-learning");
  await expect(page).toHaveURL(/\/my-learning/);
  await expect(page.getByText("Chào O01!")).toBeVisible();
});

test("O-02 skipping the goal questions and topics still saves the profile", async ({ page, request }) => {
  const who = await registerFresh(page, freshAccount("o02"));
  const name = `${who.name} O02`;

  await page.getByLabel("Họ và tên").fill(name);
  await page.getByRole("button", { name: "Tiếp tục" }).click();
  for (let i = 0; i < 4; i++) await page.getByRole("button", { name: "Bỏ qua câu này" }).click();
  await expect(page.getByRole("group", { name: "Chủ đề quan tâm" })).toBeVisible();

  await agree(page).check();
  await page.getByRole("button", { name: "Bỏ qua sở thích" }).click();
  await reachApp(page);

  const client = await api(page, request);
  const me = await (await client.get("/profiles/me")).json();
  expect(me.data.name).toBe(name);
  const learning = await (await client.get("/profiles/me/learning-profile")).json();
  expect(learning.data?.goal ?? null).toBeNull();
  expect(learning.data?.level ?? null).toBeNull();

  await page.goto(WEB + "/my-learning");
  await expect(page).toHaveURL(/\/my-learning/);
});

test("O-03 the agreement links the published policies", async ({ page, request, context }) => {
  await registerFresh(page, freshAccount("o03"));
  await page.getByLabel("Họ và tên").fill("Nguyễn Chính Sách");
  await page.getByRole("button", { name: "Tiếp tục" }).click();
  for (let i = 0; i < 4; i++) await page.getByRole("button", { name: "Bỏ qua câu này" }).click();

  // the links point at the slugs the gateway publishes
  const published = await (await request.get("http://localhost:9095/api/v1/policies")).json();
  const slug = (type: string) => published.data.find((p: { policyType: string; status: string }) => p.policyType === type && p.status === "PUBLISHED").slug;
  const terms = page.getByRole("link", { name: "Điều khoản sử dụng" });
  const privacy = page.getByRole("link", { name: "Chính sách bảo mật" });
  await expect(terms).toHaveAttribute("href", `/policies/${slug("TERMS")}`);
  await expect(privacy).toHaveAttribute("href", `/policies/${slug("PRIVACY")}`);

  // both ways to finish wait for the agreement
  await expect(page.getByRole("button", { name: "Bỏ qua sở thích" })).toHaveAttribute("aria-disabled", "true");
  await expect(page.getByRole("button", { name: "Hoàn tất" })).toHaveAttribute("aria-disabled", "true");

  // the link opens the real policy in a new tab
  const [policy] = await Promise.all([context.waitForEvent("page"), terms.click()]);
  await policy.waitForLoadState();
  await expect(policy).toHaveURL(new RegExp(`/policies/${slug("TERMS")}$`));
  await expect(policy.getByRole("heading", { level: 1, name: "Điều khoản sử dụng" })).toBeVisible();
  await expect(page).toHaveURL(/\/onboarding/);
});
