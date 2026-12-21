import { describe, expect, it } from "vitest";
import { resetRemotePlayers } from "./remotePlayers";

describe("resetRemotePlayers", () => {
  it("keeps remote avatars attached and cached for a teleport within the same room", () => {
    const avatar = { id: "peer-1" };
    const remotes = new Map([[avatar.id, avatar]]);
    const removed: typeof avatar[] = [];

    resetRemotePlayers(remotes, (remote) => removed.push(remote), false);

    expect(remotes.get(avatar.id)).toBe(avatar);
    expect(removed).toEqual([]);
  });

  it("clears remote avatars when travel changes rooms", () => {
    const avatar = { id: "peer-1" };
    const remotes = new Map([[avatar.id, avatar]]);
    const removed: typeof avatar[] = [];

    resetRemotePlayers(remotes, (remote) => removed.push(remote), true);

    expect(remotes.size).toBe(0);
    expect(removed).toEqual([avatar]);
  });
});
