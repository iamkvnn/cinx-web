import { expect, test, type Page } from "@playwright/test";
import { WEB, accounts, api, signIn } from "../support/live";
import { freshAccount, registerFresh } from "./agent1.helpers";

/** A-01…A-04: the Keycloak journey a learner goes through. */
const me = accounts("agent1-guest-auth-onboarding");

const accountMenu = (page: Page) => page.getByRole("button", { name: /^Menu tài khoản/ });

test("A-01 register a new account (verified through Keycloak admin) → signed in", async ({ page, request }) => {
  const who = await registerFresh(page, freshAccount("a01"));

  // the session is the new account's: it is signed in, and it has no profile yet, so the app asks for one
  await expect(page.getByRole("button", { name: "Đăng xuất" })).toBeVisible();
  const client = await api(page, request);
  const profile = await client.get("/profiles/me");
  expect(profile.status()).toBe(404);

  // opening another page does not ask to sign in again
  await page.goto(WEB + "/onboarding");
  await expect(page.getByLabel("Họ và tên")).toBeVisible();
  expect(who.email).toContain("@seed.example.com");
});

test("A-02 a wrong password shows Keycloak's error; the right one signs in", async ({ page }) => {
  await page.goto(WEB + "/login");
  await page.waitForURL(/\/realms\/cinx\//);
  await page.locator("#username").fill(me.learners[1]);
  await page.locator("#password").fill(me.password + "-wrong");
  await page.locator("#kc-login").click();

  // still on Keycloak, with its own message, and not signed in
  await expect(page.getByText(/chưa đúng/).first()).toBeVisible();
  await expect(page).toHaveURL(/\/realms\/cinx\//);

  await page.locator("#password").fill(me.password);
  await page.locator("#kc-login").click();
  await page.waitForURL((url) => url.origin === WEB && !url.pathname.startsWith("/auth/callback"), { timeout: 30_000 });
  await expect(accountMenu(page)).toBeVisible();
});

test("A-03 a reload keeps the session", async ({ page }) => {
  await signIn(page, me.learners[2], me.password, { path: "/my-learning" });
  await expect(page).toHaveURL(/\/my-learning/);
  await expect(accountMenu(page)).toBeVisible();

  await page.reload();
  await expect(page).toHaveURL(/\/my-learning/);
  await expect(accountMenu(page)).toBeVisible();
});

async function signOut(page: Page) {
  await accountMenu(page).click();
  await page.getByRole("menuitem", { name: "Đăng xuất" }).click();
  await page.waitForURL((url) => url.href.includes("/openid-connect/logout") || (url.origin === WEB && url.pathname === "/"), { timeout: 30_000 });
  await page.waitForLoadState("load");
}

test("A-03b signing out ends the session: a protected page asks to sign in again", async ({ page }) => {
  await signIn(page, me.learners[4], me.password, { path: "/my-learning" });
  await signOut(page);
  await page.goto(WEB + "/my-learning");
  await page.waitForURL(/\/realms\/cinx\//, { timeout: 10_000 });
  await expect(page.locator("#username")).toBeVisible();
});

test("A-03c signing out brings the learner back to the app", async ({ page }) => {
  await signIn(page, me.learners[5], me.password, { path: "/my-learning" });
  await accountMenu(page).click();
  await page.getByRole("menuitem", { name: "Đăng xuất" }).click();
  await page.waitForURL((url) => url.origin === WEB && url.pathname === "/", { timeout: 10_000 });
  await expect(page.getByRole("banner").getByRole("link", { name: "Đăng nhập" })).toBeVisible();
});

test("A-04 a learner opening Studio is denied", async ({ page }) => {
  await signIn(page, me.learners[3], me.password, { path: "/my-learning" });
  await expect(accountMenu(page)).toBeVisible();

  // the menu has no Studio entry
  await accountMenu(page).click();
  await expect(page.getByRole("menuitem", { name: "Đăng xuất" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: /Studio|Giảng dạy|Kênh/ })).toHaveCount(0);
  await page.keyboard.press("Escape");

  // the address does not open it either: the learner is sent home, still signed in
  await page.goto(WEB + "/instructor/dashboard");
  await page.waitForURL((url) => url.origin === WEB && !url.pathname.startsWith("/instructor"));
  await expect(accountMenu(page)).toBeVisible();
  await expect(page.getByRole("heading", { name: /Tổng quan|Bảng điều khiển|Dashboard/i })).toHaveCount(0);
});
