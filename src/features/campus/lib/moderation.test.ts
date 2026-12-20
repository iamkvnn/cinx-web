import { beforeEach, describe, expect, it } from "vitest";
import { useModeration } from "./moderation";

const KEY = "cinx.campus.moderation";

// the node runner's localStorage stub (src/test/setup.ts) is one shared map: clear it between cases
beforeEach(() => {
  for (const k of ["u-1", "u-9"]) localStorage.removeItem(`${KEY}.${k}`);
  useModeration.setState({ viewer: null, muted: {}, blocked: {} });
});

describe("campus mute and block", () => {
  // TC-CMP-07-04 mute and block are kept on the listener's own device, under the viewer's key, and never sent away
  it("TC-CMP-07-04 mute and block are stored under the viewer's own key and another viewer on the device sees none of them", () => {
    const store = useModeration.getState();
    store.load("u-1");
    useModeration.getState().setMuted("u-2", "Bạn A", true);
    useModeration.getState().setBlocked("u-3", "Bạn B", true);

    const saved = JSON.parse(localStorage.getItem(`${KEY}.u-1`) ?? "null");
    expect(saved).toEqual({ muted: { "u-2": "Bạn A" }, blocked: { "u-3": "Bạn B" } });

    useModeration.getState().load("u-9");
    expect(useModeration.getState().muted).toEqual({});
    expect(useModeration.getState().blocked).toEqual({});
    // the first viewer's lists come back when they sign in again on this device
    useModeration.getState().load("u-1");
    expect(useModeration.getState().blocked).toEqual({ "u-3": "Bạn B" });
  });
});
