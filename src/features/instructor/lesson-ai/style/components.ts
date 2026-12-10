import type { CardStyle, CodeStyle, FrameStyle, HeadingStyle, LessonStyle, ListStyle } from "@/shared/types/lesson-style";
import library from "../composed/data/components.json";

/** Where a piece of the page frame sits: a corner, or none. */
export type Corner = "tl" | "tr" | "bl" | "br" | "none";

export interface FrameSpec {
  id: FrameStyle;
  logo: Corner;
  lesson: Corner;
  progress: "segments" | "line" | "dots" | "none";
  progressAt: "top" | "bottom";
  pageNumber: "fraction" | "large" | "pill" | "number";
  pageAt: Corner;
  noLogo: "owner" | "lesson" | "none";
  /** the brand mark plain, or in a brand-coloured tab hanging from the top edge */
  mark: "plain" | "tab";
}

interface Parts {
  frame: FrameStyle;
  code: CodeStyle;
  card: CardStyle;
  list: ListStyle;
  heading: HeadingStyle;
}

const DEFAULTS: Parts = {
  frame: library.frame.default as FrameStyle,
  code: library.code.default as CodeStyle,
  card: library.card.default as CardStyle,
  list: library.list.default as ListStyle,
  heading: library.heading.default as HeadingStyle,
};

const known = <K extends keyof Parts>(part: K, id: unknown): id is Parts[K] => library[part].styles.some((s) => s.id === id);

/** The style of each page part for a course: its art direction's pick, or the part's default for a missing or unknown id (BR-AIS-42). */
export function partsOf(style: LessonStyle): Parts {
  const picked = style.artDirection?.components ?? {};
  const out = { ...DEFAULTS };
  for (const part of Object.keys(DEFAULTS) as (keyof Parts)[]) {
    const id = picked[part];
    if (known(part, id)) (out as Record<keyof Parts, string>)[part] = id;
  }
  return out;
}

export function frameSpec(id: FrameStyle): FrameSpec {
  const entry = (library.frame.styles.find((s) => s.id === id) ?? library.frame.styles[0]) as Omit<FrameSpec, "mark">;
  return { ...entry, mark: entry.id === "tab" ? "tab" : "plain" };
}

/** PROTOTYPE (phase 5b): the course's frame, its style's slots with any knob set on top; a tab only hangs from the top. */
export function frameOf(style: LessonStyle): FrameSpec {
  const spec = { ...frameSpec(partsOf(style).frame), ...(style.artDirection?.frameKnobs ?? {}) } as FrameSpec;
  if (spec.logo === "bl" || spec.logo === "br") spec.mark = "plain";
  return spec;
}

/** The library's shared numbers (shares of the page height), the same ones render reads. */
export const PART_NUMBERS = {
  frame: library.frame.numbers,
  background: library.background.numbers,
  code: library.code.numbers,
  card: library.card.numbers,
  list: library.list.numbers,
  heading: library.heading.numbers,
};

/** What a style adds around its content, as shares of the page height (`takes` in the library); zero for a style that adds nothing. */
export function takes(part: "code" | "list" | "heading", id: string): Record<string, number> {
  const entry = (library[part].styles as { id: string; takes?: Record<string, number> }[]).find((s) => s.id === id);
  return entry?.takes ?? {};
}

/** The marker slot of the numerals list style. */
export const NUMERAL_WIDTH = takes("list", "numerals").marker ?? 0.08;
