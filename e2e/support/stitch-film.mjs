// Stitches the filmed journeys (F1–F6) into one video with a title card before each, from the live JSON report.
// Output: claude-dev/2026-11-02-e2e-suite/recordings/ (one mp4 per journey and all-journeys.mp4). Needs ffmpeg.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const root = new URL("../../", import.meta.url).pathname;
const out = process.env.E2E_FILM_OUT ?? path.resolve(root, "../claude-dev/2026-11-02-e2e-suite/recordings");
const report = JSON.parse(readFileSync(path.join(root, "e2e/.out/live/report.json"), "utf8"));
mkdirSync(out, { recursive: true });

const films = [];
const walk = (suite) => {
  for (const spec of suite.specs ?? []) {
    for (const t of spec.tests) {
      if (t.projectName !== "film") continue;
      const last = t.results.at(-1);
      const video = last?.attachments.find((a) => a.name === "video")?.path;
      if (video && existsSync(video)) films.push({ title: spec.title, status: last.status, video });
    }
  }
  for (const child of suite.suites ?? []) walk(child);
};
for (const s of report.suites) walk(s);
films.sort((a, b) => a.title.localeCompare(b.title, "en", { numeric: true }));
if (!films.length) throw new Error("no filmed journey with a video in e2e/.out/live/report.json");

const ff = (...args) => execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...args]);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const parts = [];
for (const [i, f] of films.entries()) {
  const slug = f.title.split(" ")[0];
  const card = path.join(out, `.card-${i}.mp4`);
  const clip = path.join(out, `${slug}.mp4`);
  const label = `${f.title}${f.status === "passed" ? "" : `  (${f.status})`}`;
  // the title card is drawn by the browser (this ffmpeg build has no drawtext), then held for 2.5 s
  const png = path.join(out, `.card-${i}.png`);
  await page.setContent(`<body style="margin:0;display:grid;place-items:center;height:100vh;background:#1e1b4b;color:#fff;font:600 48px system-ui">
    <div style="text-align:center;max-width:1100px"><div style="font-size:24px;opacity:.6;margin-bottom:16px">cinx · e2e ${i + 1}/${films.length}</div>${label.replace(/</g, "&lt;")}</div></body>`);
  await page.screenshot({ path: png });
  ff("-loop", "1", "-framerate", "30", "-t", "2.5", "-i", png, "-f", "lavfi", "-t", "2.5", "-i", "anullsrc=r=44100:cl=stereo",
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", card);
  ff("-i", f.video, "-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo", "-shortest",
    "-vf", "scale=1440:900:force_original_aspect_ratio=decrease,pad=1440:900:(ow-iw)/2:(oh-ih)/2,fps=30",
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", clip);
  parts.push(card, clip);
  console.log(`${slug}: ${f.status} → ${clip}`);
}
await browser.close();
const list = path.join(out, ".concat.txt");
writeFileSync(list, parts.map((p) => `file '${p}'`).join("\n"));
ff("-f", "concat", "-safe", "0", "-i", list, "-c", "copy", path.join(out, "all-journeys.mp4"));
console.log(`all-journeys.mp4 (${films.length} journeys) → ${out}`);
