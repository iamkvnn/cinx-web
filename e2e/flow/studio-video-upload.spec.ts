import { expect, test } from "@playwright/test";
import { openLesson } from "./studio-fixtures";
import { problem } from "./support";

// Case IDs are from claude-dev/2026-12-20-test-by-ac/bo-test-case-v2.md: the primary case of an AC is TC-<US>-<n>, an edge case of it TC-<US>-<n>.<k>.

test("TC-STU-02-02 a file that is not a video is refused at once, with the wrong-type message and no upload asked", async ({ page }) => {
  const api = await openLesson(page);
  await expect(page.getByText("Kéo video vào đây hoặc chọn tệp")).toBeVisible();

  await page.locator('input[type="file"]').first().setInputFiles({ name: "notes.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4") });

  await expect(page.getByText("Chỉ nhận tệp video (MP4, MOV hoặc WebM)")).toBeVisible();
  expect(api.to("GET", "/courses/upload/presigned-url")).toHaveLength(0);
  api.done();
});

test("TC-STU-02-02.1 an MKV passes the browser's type check and is refused by the server when its upload URL is asked", async ({ page }) => {
  const api = await openLesson(page, (a) => a.on("GET", "/courses/upload/presigned-url", problem(400, "CONTENT_TYPE_NOT_ALLOWED", "video/x-matroska is not allowed")));
  await expect(page.getByText("Kéo video vào đây hoặc chọn tệp")).toBeVisible();

  await page.locator('input[type="file"]').first().setInputFiles({ name: "lecture.mkv", mimeType: "video/x-matroska", buffer: Buffer.from("mkv-bytes") });

  // the tray also says "mạng bị ngắt ở 0%" here, though the server refused the request: recorded as a wording defect
  await expect(page.getByText("Tải lên không thành công", { exact: true })).toBeVisible();
  expect(api.to("GET", "/courses/upload/presigned-url")).toHaveLength(1);
  expect(api.to("GET", "/courses/upload/presigned-url")[0].query.get("contentType")).toBe("video/x-matroska");
  expect(api.to("GET", "/courses/upload/presigned-url")[0].query.get("fileName")).toBe("lecture.mkv");
  api.done();
});
