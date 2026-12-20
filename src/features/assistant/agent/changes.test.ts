import { beforeAll, describe, expect, it, vi } from "vitest";

let changes: Awaited<ReturnType<typeof loadChanges>>;
const loadChanges = () => import("./changes");

// the module reads window at load (preview frames); the node runner has none, so a stub stands in for a plain page
beforeAll(async () => {
  vi.stubGlobal("window", { name: "", location: { href: "http://localhost/", origin: "http://localhost", pathname: "/" } });
  changes = await loadChanges();
});

describe("agent change marks", () => {
  // TC-AI-03-01.2 the page marks what the agent changed, keyed by entity and id, for the six seconds the design shows it
  it("TC-AI-03-01.2 a change from the agent marks its entity and the lesson keys it touched", () => {
    const { MARK_MS, useAgentChanges } = changes;
    useAgentChanges.setState({ marks: {} });
    useAgentChanges.getState().mark([{ entity: "learning_path", id: "p9", op: "updated", keys: ["l6", "l7"] } as never]);

    const mark = useAgentChanges.getState().marks["learning_path:p9"];
    expect(mark?.op).toBe("updated");
    expect([...(mark?.keys ?? [])].sort()).toEqual(["l6", "l7"]);
    expect(useAgentChanges.getState().marks["learning_path:other"]).toBeUndefined();
    expect(MARK_MS).toBe(6000);
  });
});
