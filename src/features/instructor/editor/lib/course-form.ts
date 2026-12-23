import type { CourseResponse, UpdateCourseRequest } from "@/shared/types";
import { parseMoney } from "./format";

/** What the three course pages edit together: one form, one PUT /courses/{id}, one autosave. */
export interface CourseForm {
  title: string;
  description: string;
  categoryId: string;
  /** digits, as typed */
  price: string;
  /** empty = no discount */
  discounted: string;
  hasCertificate: boolean;
  certificateTitle: string;
  /** always five slots; blank ones are not sent */
  outcomes: string[];
}

export const OUTCOME_SLOTS = 5;
export const OUTCOME_MAX = 120;
export const TITLE_MIN = 5;
export const TITLE_MAX = 255;

export function fromCourse(course: CourseResponse): CourseForm {
  return {
    title: course.title ?? "",
    description: course.description ?? "",
    categoryId: course.category?.id ?? "",
    price: course.price ? String(Math.round(course.price)) : "",
    discounted: course.discountedPrice ? String(Math.round(course.discountedPrice)) : "",
    hasCertificate: Boolean(course.hasCertificate),
    certificateTitle: course.certificateTitle ?? "",
    outcomes: [...(course.outcomes ?? []), ...new Array<string>(OUTCOME_SLOTS).fill("")].slice(0, OUTCOME_SLOTS),
  };
}

/**
 * The form after the server's course changed under it (CozX wrote to the course): every field the instructor has not
 * touched takes the new value, an edit of theirs stays. `adopted` says whether any field moved.
 */
export function adoptServer(base: CourseForm, form: CourseForm, next: CourseForm): { form: CourseForm; adopted: boolean } {
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const merged = { ...form };
  let adopted = false;
  for (const key of Object.keys(next) as (keyof CourseForm)[]) {
    if (!same(form[key], base[key]) || same(next[key], form[key])) continue;
    Object.assign(merged, { [key]: next[key] });
    adopted = true;
  }
  return { form: merged, adopted };
}

export interface CourseFormErrors {
  title: boolean;
  categoryId: boolean;
  description: boolean;
  price: boolean;
  /** "min": not above 0; "gte": equal to or above the price (the server rule is strict <) */
  discounted: "min" | "gte" | null;
  /** index and length of each outcome over 120 characters */
  outcomes: { index: number; length: number }[];
}

export function validateForm(form: CourseForm): CourseFormErrors {
  const price = parseMoney(form.price);
  const discounted = form.discounted.trim() ? parseMoney(form.discounted) : null;
  const title = form.title.trim().length;
  return {
    title: title < TITLE_MIN || title > TITLE_MAX,
    categoryId: !form.categoryId,
    description: !form.description.trim(),
    price: !price || price <= 0,
    discounted: form.discounted.trim() === "" ? null : !discounted || discounted <= 0 ? "min" : price !== null && discounted >= price ? "gte" : null,
    outcomes: form.outcomes.flatMap((line, index) => (line.trim().length > OUTCOME_MAX ? [{ index, length: line.trim().length }] : [])),
  };
}

export const infoErrorCount = (e: CourseFormErrors) => Number(e.title) + Number(e.categoryId) + Number(e.description);
export const priceErrorCount = (e: CourseFormErrors) => Number(e.price) + Number(e.discounted !== null);
export const introErrorCount = (e: CourseFormErrors) => e.outcomes.length;
export const hasFormErrors = (e: CourseFormErrors) => infoErrorCount(e) + priceErrorCount(e) + introErrorCount(e) > 0;

/** The PUT body. `discountedPrice` is null when empty (never auto-filled with the price); `duration` is minutes. */
export function toPayload(form: CourseForm, course: CourseResponse, duration: number | undefined): UpdateCourseRequest {
  const discounted = form.discounted.trim() ? parseMoney(form.discounted) : null;
  return {
    title: form.title.trim(),
    description: form.description.trim(),
    categoryId: form.categoryId,
    price: parseMoney(form.price) ?? 0,
    discountedPrice: discounted,
    isInSubscription: course.isInSubscription ?? false,
    duration,
    hasCertificate: form.hasCertificate,
    certificateTitle: form.hasCertificate ? form.certificateTitle.trim() || form.title.trim() : undefined,
    outcomes: form.outcomes.map((line) => line.trim()).filter(Boolean),
  };
}

/** The goals the buyer's preview and the rail count. */
export const filledOutcomes = (form: CourseForm) => form.outcomes.map((l) => l.trim()).filter(Boolean);
