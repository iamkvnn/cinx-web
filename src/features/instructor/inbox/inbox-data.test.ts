import { describe, expect, it } from "vitest";
import type { InboxGroup } from "@/shared/types";
import { filterGroups, sortGroups } from "./inbox-data";

// the server sets kind, course and urgency (DUE_SOON after 24 h, OVERDUE after 48 h); the web only orders and filters them
const group = (over: Partial<InboxGroup>): InboxGroup => ({
  key: "k", kind: "GRADING", courseId: "c1", courseTitle: "Khoá 1", targetId: "l1", title: "Bài 1", count: 1, upvotes: 0, eligible: 0,
  oldestAt: "2026-12-18T08:00:00Z", urgency: "NEW", ...over,
} as InboxGroup);

describe("studio inbox queue", () => {
  // TC-STU-07-01 the open work is grouped by course and kind, and the queue lists OVERDUE first, then DUE_SOON, then NEW
  it("TC-STU-07-01 the queue puts OVERDUE before DUE_SOON before NEW, then the oldest first; the course and kind filters keep only their groups", () => {
    const groups = [
      group({ key: "new", urgency: "NEW", oldestAt: "2026-12-19T08:00:00Z" }),
      group({ key: "due", urgency: "DUE_SOON", oldestAt: "2026-12-19T06:00:00Z" }),
      group({ key: "late-b", urgency: "OVERDUE", oldestAt: "2026-12-16T06:00:00Z", courseId: "c2", kind: "QUESTIONS" }),
      group({ key: "late-a", urgency: "OVERDUE", oldestAt: "2026-12-15T06:00:00Z" }),
    ];
    expect(sortGroups(groups).map((g) => g.key)).toEqual(["late-a", "late-b", "due", "new"]);

    expect(filterGroups({ groups } as never, { course: "c2", kind: null }).map((g) => g.key)).toEqual(["late-b"]);
    expect(filterGroups({ groups } as never, { course: "all", kind: "q" }).map((g) => g.key)).toEqual(["late-b"]);
    expect(filterGroups({ groups } as never, { course: "all", kind: "g" }).map((g) => g.key)).toEqual(["new", "due", "late-a"]);
  });
});
