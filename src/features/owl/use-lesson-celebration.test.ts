import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OwlWardrobeResponse, UserStreakResponse } from "@/shared/types";

const streakApi = vi.hoisted(() => ({ getMyStreak: vi.fn(), getMine: vi.fn() }));
const cache = vi.hoisted(() => new Map<string, unknown>());
const celebrate = vi.hoisted(() => vi.fn());

vi.mock("react", async (orig) => ({ ...(await orig<Record<string, unknown>>()), useCallback: (fn: unknown) => fn }));
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({
    getQueryData: (key: readonly string[]) => cache.get(key.join("/")) ?? null,
    setQueryData: (key: readonly string[], value: unknown) => cache.set(key.join("/"), value),
  }),
}));
vi.mock("@/shared/api/endpoints/learning-api", () => ({
  StreakApi: { getMyStreak: streakApi.getMyStreak },
  OwlWardrobeApi: { getMine: streakApi.getMine },
}));
vi.mock("./api", () => ({ owlKeys: { wardrobe: ["learning", "owl", "wardrobe"] } }));
vi.mock("./celebration/store", () => ({ useOwlCelebration: (pick: (s: { celebrate: typeof celebrate }) => unknown) => pick({ celebrate }) }));

import { useLessonCelebration as lessonCelebration } from "./use-lesson-celebration";

const streak = (over: Partial<UserStreakResponse>) => ({ currentStreak: 0, highestStreak: 0, ...over }) as UserStreakResponse;
const wardrobe = (items: unknown[], equipped = null) => ({ items, equipped }) as unknown as OwlWardrobeResponse;

/** Runs one lesson completion: the cached streak is `before`, the server then answers `after`. */
async function finishLesson(before: UserStreakResponse | null, after: UserStreakResponse | null, items: unknown[] = []) {
  cache.clear();
  if (before) cache.set("learning/streak", before);
  streakApi.getMyStreak.mockResolvedValue({ data: after });
  streakApi.getMine.mockResolvedValue({ data: wardrobe(items) });
  await lessonCelebration()();
  return celebrate.mock.calls.at(-1)![0];
}

describe("useLessonCelebration (TC-GAMR-04-04)", () => {
  beforeEach(() => {
    celebrate.mockClear();
    streakApi.getMyStreak.mockReset();
    streakApi.getMine.mockReset();
  });

  it("TC-GAMR-04-04 a lesson that extends the streak celebrates as a lesson, flame bouncing", async () => {
    // 4 → 5 crosses no milestone (3, 7, 30, 100)
    const c = await finishLesson(streak({ currentStreak: 4, highestStreak: 5 }), streak({ currentStreak: 5, highestStreak: 5 }));
    expect(c).toMatchObject({ kind: "lesson", streak: 5, extended: true, relit: false });
  });

  it("TC-GAMR-04-04.1 the best streak crossing 3, 7, 30 or 100 makes it a milestone", async () => {
    const c = await finishLesson(streak({ currentStreak: 6, highestStreak: 6 }), streak({ currentStreak: 7, highestStreak: 7 }));
    expect(c.kind).toBe("milestone");
  });

  it("TC-GAMR-04-04.2 a lost streak that runs again is relit, not extended from zero", async () => {
    const c = await finishLesson(streak({ currentStreak: 0, highestStreak: 5 }), streak({ currentStreak: 1, highestStreak: 5 }));
    expect(c).toMatchObject({ kind: "lesson", relit: true, streak: 1 });
  });

  it("TC-GAMR-04-04.3 the item this lesson opened is the one the celebration shows", async () => {
    const seven = { id: "owl-flame", unlocked: true, unlockRule: "STREAK", streakDays: 7 };
    const eight = { id: "owl-later", unlocked: true, unlockRule: "STREAK", streakDays: 8 };
    const c = await finishLesson(streak({ currentStreak: 6, highestStreak: 6 }), streak({ currentStreak: 7, highestStreak: 7 }), [seven, eight]);
    expect(c.unlocked).toBe(seven);
  });

  it("TC-GAMR-04-04.4 a failed streak call still celebrates the lesson, with no count", async () => {
    cache.clear();
    streakApi.getMyStreak.mockRejectedValue(new Error("network"));
    streakApi.getMine.mockResolvedValue({ data: wardrobe([]) });
    await lessonCelebration()();
    expect(celebrate.mock.calls.at(-1)![0]).toMatchObject({ kind: "lesson", streak: null, unlocked: null });
  });
});
