import { describe, expect, it } from "vitest";
import { toRequest, type ProfileDraft } from "./profile-model";

const saved: ProfileDraft = { name: "Nguyễn Thu Hà", bio: "Giảng viên", phone: "0901234567", gender: "FEMALE" };

describe("toRequest (TC-STU-11-01)", () => {
  it("TC-STU-11-01 only changed fields are sent, a cleared text is sent as empty, and an unpicked gender is left out", () => {
    const changed = toRequest(saved, { ...saved, bio: "  Giảng viên Java  " });
    expect(changed).toEqual({ name: "Nguyễn Thu Hà", bio: "Giảng viên Java" });
    expect(changed).not.toHaveProperty("phoneNumber");
    expect(changed).not.toHaveProperty("gender");

    const cleared = toRequest(saved, { ...saved, phone: "" });
    expect(cleared.phoneNumber).toBe("");

    const unpicked = toRequest(saved, { ...saved, gender: undefined });
    expect(unpicked).not.toHaveProperty("gender");
  });
});
