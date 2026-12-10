import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { API, WEB, accounts, unique, verifyUser } from "../support/live";

const range = accounts("agent1-guest-auth-onboarding");

export type Fresh = { email: string; password: string; name: string };

/** A new e-mail and name that no other run uses. The password is the seeded one (a throwaway local account anyway). */
export function freshAccount(prefix = "e2e"): Fresh {
  const tag = unique(prefix).replace(/[^a-z0-9]/gi, "").toLowerCase();
  return { email: `e2e-${tag}@seed.example.com`, password: range.password, name: `Nguyễn Test${tag.slice(-4).replace(/\d/g, "x")}` };
}

/** Fills Keycloak's registration form (the page is already open) and submits it. */
export async function fillRegistration(page: Page, who: Fresh) {
  const words = who.name.split(" ");
  await page.locator("#email").fill(who.email);
  await page.locator("#lastName").fill(words.slice(0, -1).join(" "));
  await page.locator("#firstName").fill(words[words.length - 1]);
  await page.locator("#password").fill(who.password);
  await page.locator("#password-confirm").fill(who.password);
  await page.getByRole("button", { name: "Tạo tài khoản" }).click();
}

/**
 * Registers through the real Keycloak form and returns once the app shows onboarding. The realm asks for a verified
 * e-mail and no mail is sent locally, so the account is verified through Keycloak admin and the page is reloaded.
 */
export async function registerFresh(page: Page, who: Fresh = freshAccount()) {
  await page.goto(WEB + "/register");
  await page.waitForURL(/\/realms\/cinx\//);
  await fillRegistration(page, who);
  await page.waitForURL(/required-action|\/onboarding/);
  if (!page.url().includes("/onboarding")) {
    verifyUser(who.email);
    await page.reload();
  }
  await page.waitForURL((url) => url.origin === WEB && url.pathname === "/onboarding", { timeout: 30_000 });
  await expect(page.getByLabel("Họ và tên")).toBeVisible();
  return who;
}

/** Answers the four goal questions (the first option of each) and lands on the topics step. */
export async function answerGoalQuestions(page: Page) {
  for (let i = 0; i < 4; i++) {
    await page.getByRole("radio").first().click();
    await page.getByRole("button", { name: "Tiếp tục" }).click();
  }
  await expect(page.getByRole("group", { name: "Chủ đề quan tâm" })).toBeVisible();
}

/** A public gateway read (no token); a generous timeout because six suites share the one local stack. */
export async function pub(request: APIRequestContext, path: string, params?: Record<string, string | number>) {
  const response = await request.get(API + path, { params, timeout: 60_000 });
  expect(response.ok(), `GET ${path}`).toBeTruthy();
  return (await response.json()) as { data: any; meta?: { totalElements?: number } }; // eslint-disable-line @typescript-eslint/no-explicit-any
}
