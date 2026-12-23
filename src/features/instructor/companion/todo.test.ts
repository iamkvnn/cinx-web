import { describe, expect, it } from "vitest";
import { settleTodo } from "./todo";

const data = { id: "progress", title: "Draft", percent: 60, items: [{ label: "Read", state: "done" as const }, { label: "Propose", state: "doing" as const }] };
const action = { id: "a1" } as never;

describe("settleTodo", () => {
  it("ticks the open step of a turn that delivered", () => {
    const out = settleTodo(data, { phase: "done", actions: [action], cards: [] });
    expect(out.items.map((i) => i.state)).toEqual(["done", "done"]);
    expect(out.percent).toBeUndefined();
  });

  it("leaves it open when the turn stopped or delivered nothing", () => {
    for (const turn of [{ phase: "stopped" as const, actions: [action], cards: [] }, { phase: "done" as const, actions: [], cards: [] }]) {
      expect(settleTodo(data, turn).items[1].state).toBe("todo");
    }
  });

  it("keeps it running while the turn streams", () => {
    expect(settleTodo(data, { phase: "streaming", actions: [], cards: [] })).toBe(data);
  });
});
