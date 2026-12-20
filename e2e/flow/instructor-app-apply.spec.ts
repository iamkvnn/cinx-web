import { expect, test } from "@playwright/test";
import { API, flow, ok, problem } from "./support";

// Case IDs are from claude-dev/2026-12-20-test-by-ac/bo-test-case-v2.md (instructor-application spec).

const FORM = { id: "u-learner", name: "Trần Minh Anh", email: "minhanh@example.com", roles: ["LEARNER"], hasCv: false, bio: "", isPartnershipTerminated: false };
const PENDING = { ...FORM, instructorApplicationStatus: "PENDING", instructorApplicationSubmittedAt: "2026-12-20T08:00:00Z" };
const INTRO = "Năm năm làm frontend, muốn dạy React cho người mới bắt đầu tại cinx.";

test("TC-TEACH-01-02 a stale form that resends an active application gets 400 and the page turns to the pending state", async ({ page }) => {
  const api = await flow(page, "learner");
  api.quietGets();
  let sent = false;
  // the page still shows the form until the 400 makes it refetch the profile
  api.on("GET", "/profiles/me", () => ok(sent ? PENDING : FORM));
  api.on("GET", "/profiles/upload/cv-presigned-url", ok({ presignedUrl: `${API}/upload/cv-1`, fileKey: "cvs/u-learner/cv-1.pdf" }));
  api.on("PUT", "/upload/cv-1", { status: 200, body: {} });
  api.on("POST", "/instructor-applications", () => {
    sent = true;
    return problem(400, "BAD_REQUEST", "An instructor application is already active");
  });
  await page.goto("/teach");

  await page.getByLabel("CV", { exact: true }).setInputFiles({ name: "cv.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 flow") });
  await page.getByLabel("Giới thiệu bản thân").fill(INTRO);
  await page.getByRole("button", { name: "Gửi đơn", exact: true }).click();

  await expect(page.getByText("Đơn đang chờ duyệt", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Gửi đơn", exact: true })).toHaveCount(0);
  expect(api.to("POST", "/instructor-applications")).toHaveLength(1);
  expect(api.to("POST", "/instructor-applications")[0].body).toMatchObject({ cvFileKey: "cvs/u-learner/cv-1.pdf", bio: INTRO });
  api.done();
});
