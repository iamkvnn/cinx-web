import { expect, test } from "@playwright/test";
import { flow, ok } from "./support";

// Case IDs are from claude-dev/2026-12-20-test-by-ac/bo-test-case-v2.md (instructor-application spec).

const REJECTED = {
  id: "u-learner", name: "Trần Minh Anh", email: "minhanh@example.com", roles: ["LEARNER"],
  bio: "Năm năm làm frontend, muốn dạy React cho người mới bắt đầu.", hasCv: true,
  instructorApplicationStatus: "REJECTED", instructorApplicationRejectionReason: "CV thiếu dự án thực tế.",
  instructorApplicationSubmittedAt: "2026-12-10T09:00:00Z", isPartnershipTerminated: false,
};

test("TC-TEACH-02-01 a rejected applicant sees the reason, the CV they sent and the introduction already filled in", async ({ page }) => {
  const api = await flow(page, "learner");
  api.quietGets();
  api.on("GET", "/profiles/me", ok(REJECTED));
  await page.goto("/teach");

  await expect(page.getByText("Đơn chưa được duyệt", { exact: true })).toBeVisible();
  await expect(page.getByText("CV thiếu dự án thực tế.")).toBeVisible();
  await expect(page.getByText("CV bạn gửi lần trước")).toBeVisible();
  await expect(page.getByLabel("Giới thiệu bản thân")).toHaveValue(REJECTED.bio);
  await expect(page.getByRole("button", { name: "Gửi lại đơn", exact: true })).toBeVisible();
  // opening the page sends nothing: the application is only sent on the button
  expect(api.to("POST", "/instructor-applications")).toHaveLength(0);
  api.done();
});
