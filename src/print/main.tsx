import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/noto-sans";
import "@fontsource-variable/noto-serif";
import "@fontsource/be-vietnam-pro/500.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource/be-vietnam-pro/700.css";
import "@/styles/globals.css";
import "./print.css";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { DEFAULT_STYLE, FONT_FACES } from "@/features/instructor/lesson-ai/style/spec";
import { PAGE_RULE } from "./page-rule";
import { PrintPages } from "./PrintPages";

/**
 * The page the render worker prints to PDF: no auth, router or API. The worker sets `window.__CINX_LESSON__` before the
 * page loads (`mode` is "reading", the default, or "slides") and waits for `document.body.dataset.ready`; "true" once
 * every scene is drawn and the fonts are in.
 */
async function main() {
  const lesson = window.__CINX_LESSON__;
  if (!lesson) {
    document.body.dataset.ready = "error";
    return;
  }
  document.documentElement.lang = lesson.language;
  const page = document.createElement("style");
  page.textContent = PAGE_RULE[lesson.mode === "slides" ? "slides" : "reading"];
  document.head.append(page);
  document.title = lesson.lessonTitle;
  flushSync(() => createRoot(document.getElementById("root")!).render(<PrintPages lesson={lesson} />));

  // a font file is fetched only when text uses it: ask for the faces the scenes use, with their own text for the subset
  const text = lesson.scenes.map((scene) => `${scene.heading} ${scene.lines.join(" ")} ${scene.narration}`).join(" ");
  const code = lesson.scenes.map((scene) => scene.code ?? "").join(" ");
  const faces = FONT_FACES[(lesson.style ?? DEFAULT_STYLE).font];
  await Promise.all([
    ...faces.map((face) => document.fonts.load(face, `${text} 0123456789 /`)),
    document.fonts.load('400 16px "JetBrains Mono Variable"', code || "x"),
    document.fonts.load('700 16px "JetBrains Mono Variable"', code || "x"),
  ]).catch(() => undefined);
  await document.fonts.ready;
  document.body.dataset.ready = "true";
}

void main();
