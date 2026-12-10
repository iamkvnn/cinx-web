import type { Friend, FriendRelations, FriendRequest } from "@/shared/types/friends";
import { ok, problem } from "./envelope";
import type { FixtureContext, FixtureRoute } from "./types";

const DAY = 86_400_000;
const HOUR = 3_600_000;

type People = { friends: Friend[]; incoming: FriendRequest[]; outgoing: FriendRequest[] };

/** A learner with friends made over two months, two people waiting for an answer and one request out. */
function people(now: Date): People {
  const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();
  const friend = (userId: string, name: string, days: number): Friend => ({ userId, name, avatarUrl: null, since: ago(days * DAY) });
  const request = (id: string, userId: string, name: string, hours: number): FriendRequest => ({ id, userId, name, avatarUrl: null, createdAt: ago(hours * HOUR) });
  return {
    friends: [
      friend("u-lan", "Nguyễn Hoàng Lan", 1),
      friend("u-duc", "Phạm Minh Đức", 3),
      friend("u-thao", "Lê Phương Thảo", 6),
      friend("u-khoa", "Trần Đăng Khoa", 12),
      friend("u-vy", "Đỗ Tường Vy", 20),
      friend("u-quan", "Bùi Anh Quân", 34),
      friend("u-ngoc", "Võ Bảo Ngọc", 47),
      friend("u-son", "Hồ Thanh Sơn", 61),
    ],
    incoming: [request("fr-in-1", "u-hieu", "Đặng Trung Hiếu", 0.4), request("fr-in-2", "u-mai", "Lý Thanh Mai", 26)],
    outgoing: [request("fr-out-1", "u-tuan", "Ngô Quốc Tuấn", 50)],
  };
}

// accepts, declines and unfriends survive refetches within one page load, so the tab can be clicked through
let state: People | null = null;

function relationOf(p: People, id: string) {
  if (p.friends.some((f) => f.userId === id)) return { state: "friends" as const, requestId: null };
  const asked = p.incoming.find((r) => r.userId === id);
  if (asked) return { state: "incoming" as const, requestId: asked.id };
  const sent = p.outgoing.find((r) => r.userId === id);
  if (sent) return { state: "outgoing" as const, requestId: sent.id };
  return { state: "none" as const, requestId: null };
}

/** The friend API (contract J2) for the learner: `empty` has nobody, `error` fails the lists, `loading` hangs them. */
export function friendsRoutes({ persona, now, state: previewState }: FixtureContext): FixtureRoute[] {
  if (persona !== "learner") return [];
  if (previewState !== "default") {
    const reply = () => (previewState === "empty" ? null : previewState === "error" ? problem(500, "Preview error") : ("never" as const));
    return [
      { method: "GET", path: "/users/me/friends", reply: () => reply() ?? ok({ items: [], nextCursor: null }) },
      { method: "GET", path: "/users/me/friend-requests", reply: () => reply() ?? ok([]) },
    ];
  }
  state ??= people(now);
  const p = () => state!;
  return [
    {
      method: "GET",
      path: "/users/me/friends",
      reply: (req) => {
        const limit = Number(req.query.get("limit") ?? 50);
        const from = Number(req.query.get("cursor") ?? 0);
        const page = p().friends.slice(from, from + limit);
        return ok({ items: page, nextCursor: from + limit < p().friends.length ? String(from + limit) : null });
      },
    },
    {
      method: "GET",
      path: "/users/me/friends/relations",
      reply: (req) => {
        const ids = (req.query.get("userIds") ?? "").split(",").filter(Boolean);
        return ok(Object.fromEntries(ids.map((id) => [id, relationOf(p(), id)])) as FriendRelations);
      },
    },
    {
      method: "DELETE",
      path: /^\/users\/me\/friends\/([^/]+)$/,
      reply: (_req, m) => {
        state = { ...p(), friends: p().friends.filter((f) => f.userId !== decodeURIComponent(m![1])) };
        return { status: 204 };
      },
    },
    { method: "GET", path: "/users/me/friend-requests", reply: (req) => ok(req.query.get("direction") === "outgoing" ? p().outgoing : p().incoming) },
    {
      method: "POST",
      path: "/users/me/friend-requests",
      reply: (req) => {
        const userId = (req.body as { userId: string }).userId;
        const asked = p().incoming.find((r) => r.userId === userId);
        if (asked) {
          state = { ...p(), incoming: p().incoming.filter((r) => r !== asked), friends: [{ userId, name: asked.name, avatarUrl: null, since: now.toISOString() }, ...p().friends] };
          return { status: 201, body: { success: true, data: { id: asked.id, status: "ACCEPTED" } } };
        }
        const id = `fr-out-${p().outgoing.length + 2}`;
        state = { ...p(), outgoing: [{ id, userId, name: userId, avatarUrl: null, createdAt: now.toISOString() }, ...p().outgoing] };
        return { status: 201, body: { success: true, data: { id, status: "PENDING" } } };
      },
    },
    {
      method: "POST",
      path: /^\/users\/me\/friend-requests\/([^/]+)\/(accept|decline)$/,
      reply: (_req, m) => {
        const asked = p().incoming.find((r) => r.id === m![1]);
        if (!asked) return problem(404, "Friend request not found");
        const incoming = p().incoming.filter((r) => r !== asked);
        const friends = m![2] === "accept" ? [{ userId: asked.userId, name: asked.name, avatarUrl: null, since: new Date().toISOString() }, ...p().friends] : p().friends;
        state = { ...p(), incoming, friends };
        return { status: 204 };
      },
    },
    {
      method: "DELETE",
      path: /^\/users\/me\/friend-requests\/([^/]+)$/,
      reply: (_req, m) => {
        state = { ...p(), outgoing: p().outgoing.filter((r) => r.id !== m![1]) };
        return { status: 204 };
      },
    },
  ];
}
