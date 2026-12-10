import type { CourseReadiness } from "@/shared/types";
import type { CourseFormErrors } from "../lib/course-form";
import { infoErrorCount, introErrorCount, priceErrorCount } from "../lib/course-form";
import type { CircleState } from "../ui/StatusGlyphs";
import type { EditorPageKey } from "../editor-model";

export type RailKey = "info" | "cover" | "goalsLong" | "lessons" | "price";

export interface RailItem {
  key: RailKey;
  state: CircleState;
  /** shown on the right of the row ("2 lỗi", "Thiếu", "9/32"); the ring counts the rows that are "ok" */
  note?: { key: "errors" | "missing" | "fix" | "ratio"; n?: number; ready?: number; total?: number };
  /** how many lessons are still empty (key "lessons") */
  empty?: number;
  /** where a click goes */
  page?: EditorPageKey;
}

/** Folds server readiness problems and local input errors into info, cover, lessons, price (plus goals while too long). */
export function buildRail(readiness: CourseReadiness | null | undefined, errors: CourseFormErrors): RailItem[] {
  const has = (code: string) => readiness?.problems.some((p) => p.code === code) ?? false;
  const empty = readiness?.problems.filter((p) => p.code === "LESSON_EMPTY").length ?? 0;
  const info = infoErrorCount(errors);
  const price = priceErrorCount(errors);
  const items: RailItem[] = [
    { key: "info", page: "info", state: info ? "err" : has("DESCRIPTION_MISSING") ? "todo" : "ok", note: info ? { key: "errors", n: info } : undefined },
    { key: "cover", page: "intro", state: has("COVER_MISSING") ? "todo" : "ok", note: has("COVER_MISSING") ? { key: "missing" } : undefined },
  ];
  if (introErrorCount(errors)) items.push({ key: "goalsLong", page: "intro", state: "err", note: { key: "fix" } });
  items.push(
    has("NO_LESSON")
      ? { key: "lessons", state: "todo" }
      : empty
        ? { key: "lessons", state: "todo", empty }
        : { key: "lessons", state: "ok", note: readiness ? { key: "ratio", ready: readiness.readyLessons, total: readiness.totalLessons } : undefined },
    { key: "price", page: "price", state: price ? "err" : has("PRICE_INVALID") ? "todo" : "ok", note: price ? { key: "errors", n: price } : undefined },
  );
  return items;
}

/** Tree notes of the three course pages: the same states as the rail, "n lỗi" or "1 việc". */
export function pageStatuses(readiness: CourseReadiness | null | undefined, errors: CourseFormErrors) {
  const has = (code: string) => readiness?.problems.some((p) => p.code === code) ?? false;
  const info = infoErrorCount(errors);
  const intro = introErrorCount(errors);
  const price = priceErrorCount(errors);
  const todo = (n: number) => (readiness ? n : 0);
  return {
    info: { state: info ? "err" : has("DESCRIPTION_MISSING") ? "todo" : "ok", errors: info, todo: todo(Number(has("DESCRIPTION_MISSING"))) },
    intro: { state: intro ? "err" : has("COVER_MISSING") ? "todo" : "ok", errors: intro, todo: todo(Number(has("COVER_MISSING"))) },
    price: { state: price ? "err" : has("PRICE_INVALID") ? "todo" : "ok", errors: price, todo: todo(Number(has("PRICE_INVALID"))) },
  } satisfies Record<EditorPageKey, { state: CircleState; errors: number; todo: number }>;
}
