import type { PrintMode } from "./PrintPages";

/** The `@page` rule of a mode: the worker prints with the page size the CSS asks for. */
export const PAGE_RULE: Record<PrintMode, string> = {
  reading: "@page { size: A4; margin: 0 }",
  slides: "@page { size: 1280px 720px; margin: 0 }",
};
