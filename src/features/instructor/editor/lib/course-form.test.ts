import { describe, expect, it } from "vitest";
import { adoptServer, fromCourse } from "./course-form";

const course = (title: string, description: string) => fromCourse({ title, description } as never);

describe("adoptServer", () => {
  const base = course("Old name", "Old text");

  it("takes what changed on the server when nothing was typed", () => {
    const next = course("New name", "New text");
    expect(adoptServer(base, base, next)).toEqual({ form: next, adopted: true });
  });

  it("keeps the field the instructor is editing", () => {
    const out = adoptServer(base, { ...base, description: "Typed here" }, course("New name", "New text"));
    expect([out.form.title, out.form.description]).toEqual(["New name", "Typed here"]);
  });

  it("changes nothing when the server holds what the form already has", () => {
    const typed = course("Saved name", "Old text");
    expect(adoptServer(base, typed, typed).adopted).toBe(false);
  });
});
