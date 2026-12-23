import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { applyAgentChanges } from "./changes";

// the real modules read the browser session when imported
vi.mock("@/shared/config/preview", () => ({ previewProposal: () => false }));
vi.mock("../queries", () => ({ assistantKeys: { memories: ["assistant", "memories"] } }));

const stale = (client: QueryClient, key: readonly unknown[]) => client.getQueryState(key)?.isInvalidated;

describe("applyAgentChanges", () => {
  it("refreshes every page that shows a course the agent wrote to", () => {
    const client = new QueryClient();
    const keys = [["studio", "editor", "c1", "draft"], ["studio", "course", "c1"], ["studio", "courses", "{}"], ["studio", "overview", "a", "b", "c1"]];
    for (const key of keys) client.setQueryData(key, {});
    applyAgentChanges(client, [{ entity: "course", id: "c1", op: "updated" }]);
    expect(keys.map((key) => stale(client, key))).toEqual([true, true, true, true]);
  });

  it("leaves other features alone", () => {
    const client = new QueryClient();
    client.setQueryData(["learning-paths", "list"], {});
    applyAgentChanges(client, [{ entity: "course", id: "c1", op: "updated" }]);
    expect(stale(client, ["learning-paths", "list"])).toBe(false);
  });
});
