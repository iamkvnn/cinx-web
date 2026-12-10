import { deflateSync } from "node:zlib";
import { expect, type Locator, type Page } from "@playwright/test";
import { WEB } from "../support/live";

function crc32(buf: Buffer) {
  let crc = 0xffffffff;
  for (const byte of buf) {
    crc ^= byte;
    for (let k = 0; k < 8; k++) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

/** A solid-colour PNG (a course cover must be an image of at least 1280x720). */
export function solidPng(width = 1280, height = 720): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 2;
  const row = Buffer.alloc(1 + width * 3, 0x66);
  row[0] = 0;
  const raw = Buffer.concat(Array.from({ length: height }, () => row));
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), pngChunk("IHDR", header), pngChunk("IDAT", deflateSync(raw)), pngChunk("IEND", Buffer.alloc(0))]);
}

/** A tiny PDF for an article lesson. */
export function tinyPdf(): Buffer {
  return Buffer.from("%PDF-1.1\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n");
}

/** Creates a draft course through the "Tạo khoá học mới" dialog; resolves with its id once the editor has opened. */
export async function createCourseThroughUi(page: Page, title: string, opts: { category?: string; description?: string; price?: string } = {}) {
  await page.goto(WEB + "/instructor/courses");
  await page.getByRole("button", { name: "Tạo khoá học" }).or(page.getByRole("link", { name: "Tạo khoá học" })).first().click();
  const dialog = page.getByRole("dialog", { name: "Tạo khoá học mới" });
  await dialog.getByLabel("Tên khoá học").fill(title);
  // the app's own Select (Radix), not a native <select>
  await dialog.getByLabel("Danh mục").click();
  await page.getByRole("option", { name: opts.category ?? "Lập trình Web" }).click();
  await dialog.getByLabel("Mô tả ngắn").fill(opts.description ?? "Khoá học do bài kiểm thử đầu cuối tạo ra.");
  await dialog.getByLabel(/Giá gốc/).fill(opts.price ?? "199000");
  await dialog.getByRole("button", { name: "Tạo và bắt đầu soạn" }).click();
  await page.waitForURL(/\/instructor\/courses\/[0-9a-f-]{36}\/edit/);
  return /courses\/([0-9a-f-]{36})\/edit/.exec(page.url())![1];
}

/** Adds a chapter to an empty curriculum and then one lesson of the given type, through the tree's inline boxes. */
export async function addChapter(page: Page, name: string) {
  await page.getByRole("button", { name: "Thêm chương đầu tiên" }).or(page.getByRole("button", { name: "Thêm chương", exact: true })).last().click();
  await page.keyboard.type(name);
  await page.keyboard.press("Enter");
  await expect(page.getByText(name, { exact: true }).first()).toBeVisible();
}

export async function addLesson(page: Page, title: string, kind: "Video" | "Bài đọc" | "Quiz" | "Bài tập") {
  await page.getByRole("button", { name: "Thêm bài", exact: true }).last().click();
  const composer = page.getByRole("group", { name: "Thêm bài mới" });
  await composer.getByRole("radio", { name: kind }).click();
  const input = composer.getByLabel("Tên bài");
  await input.fill(title);
  await input.press("Enter");
  await expect(page.getByText(title, { exact: true }).first()).toBeVisible();
}

export function fileChooser(page: Page, accept: string): Locator {
  return page.locator(`input[type=file][accept*="${accept}"]`).first();
}

/** Opens a course in the editor and waits for its curriculum tree (the first load can be slow while other suites run). */
export async function openEditor(page: Page, courseId: string, query = "") {
  await page.goto(`${WEB}/instructor/courses/${courseId}/edit${query}`);
  await expect(page.getByLabel("Lọc bài, nhảy tới…")).toBeVisible({ timeout: 60_000 });
}
