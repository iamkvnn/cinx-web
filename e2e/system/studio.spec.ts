import { expect, test } from "@playwright/test";
import { INSTRUCTOR, signIn, unique } from "./support";

test("TC-STU-01-01.1 E2E-STU-01 an instructor sees their course list and sees Create course", async ({ page }) => {
  await signIn(page, INSTRUCTOR, "/instructor/courses");
  await expect(page).toHaveURL(/\/instructor\/courses/);
  await expect(page.getByRole("link", { name: "Tạo khoá học" }).first()).toBeVisible();
});

test("TC-STU-01-02.1 E2E-STU-02 the create dialog names what is missing and a course with a price above 0 is created", async ({ page }) => {
  await signIn(page, INSTRUCTOR, "/instructor/courses");
  await page.getByRole("link", { name: "Tạo khoá học" }).first().click();
  const submit = page.getByRole("button", { name: "Tạo và bắt đầu soạn" });
  await expect(submit).toBeDisabled();
  await expect(page.getByText("giá gốc lớn hơn 0")).toBeVisible();

  await page.locator("#create-title").fill(unique("Khoá học kiểm thử"));
  await page.locator("#create-category").click();
  await page.getByRole("option").first().click();
  await page.locator("#create-description").fill("Khoá học tạo bởi bộ kiểm thử E2E");
  await expect(submit).toBeDisabled();
  await expect(page.getByText("giá gốc lớn hơn 0")).toBeVisible();

  await page.locator("#create-price").fill("199000");
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(page).toHaveURL(/\/instructor\/courses\/[^/]+/);
});
