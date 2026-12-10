import { previewProposal } from "@/shared/config/preview";
import type { CampusEvent, CampusPresence, CampusSeason, CampusSeasonNow, CampusZone, MyCampusZone } from "@/shared/types";
import type { CampusPresencePrefs, OnlineFriend } from "@/shared/types/campus-presence";
import { ok, problem } from "./envelope";
import type { FixtureContext, FixtureRoute } from "./types";

// flags: "cmp-free" (the instructor is on the free plan: a small zone, no lecture hall, quiz games used up),
// "cmp-nozone" (the instructor has not created a zone yet)

const at = (now: Date, minutes: number) => new Date(now.getTime() + minutes * 60_000).toISOString();

// bells rung or silenced in this preview session, over the events' own `reminded`
const bells = new Map<string, boolean>();

const zones = (persona: string): CampusZone[] => [
  { id: "z-lan", title: "Khu của cô Lan", subtitle: "React từ con số 0 · Hooks, Router và dự án cuối khoá", ownerId: "u-lan", ownerName: "Phạm Ngọc Lan", capacity: 40, online: 23, sessions: 4, open: true, canEnter: true },
  { id: "z-nhung", title: "Phòng thí nghiệm Dữ liệu", subtitle: "SQL, Pandas và trực quan hoá cho người mới", ownerId: "u-instructor", ownerName: "Nguyễn Thị Hồng Nhung", capacity: 40, online: 9, sessions: 1, open: true, canEnter: persona === "instructor" },
  { id: "z-minh", title: "Khu của thầy Minh", subtitle: "Python ứng dụng và tự động hoá công việc văn phòng", ownerId: "u-minh", ownerName: "Lê Quang Minh", capacity: 100, online: 41, sessions: 6, open: true, canEnter: false },
  { id: "z-thu", title: "Xưởng thiết kế của Thu", subtitle: "Figma, UI kit và portfolio xin việc", ownerId: "u-thu", ownerName: "Đặng Hoài Thu", capacity: 15, online: 0, sessions: 0, open: true, canEnter: true },
];

const events = (now: Date, persona: string): CampusEvent[] => [
  { id: "e-1", title: "Quiz React tuần 4: useEffect và vòng đời component", kind: "quiz", startsAt: at(now, -10), endsAt: at(now, 35), live: true, zoneId: "z-lan", zoneTitle: "Khu của cô Lan", ownerName: "Phạm Ngọc Lan", canEnter: true, reminded: false, courseId: "c-react", courseTitle: "React từ con số 0" },
  { id: "e-2", title: "Chữa bài tập SQL: JOIN nhiều bảng", kind: "lecture", startsAt: at(now, 95), endsAt: at(now, 155), live: false, zoneId: "z-nhung", zoneTitle: "Phòng thí nghiệm Dữ liệu", ownerName: "Nguyễn Thị Hồng Nhung", canEnter: persona === "instructor", reminded: false, courseId: "c-data", courseTitle: "SQL cho người mới" },
  { id: "e-3", title: "Đêm hỏi đáp AI cho người đi làm", kind: "meetup", startsAt: at(now, 600), endsAt: at(now, 690), live: false, zoneId: "z-minh", zoneTitle: "Khu của thầy Minh", ownerName: "Lê Quang Minh", canEnter: false, reminded: false, courseId: null, courseTitle: null },
  { id: "e-4", title: "Review portfolio: mỗi bạn 5 phút góp ý", kind: "meetup", startsAt: at(now, 1500), endsAt: at(now, 1590), live: false, zoneId: "z-thu", zoneTitle: "Xưởng thiết kế của Thu", ownerName: "Đặng Hoài Thu", canEnter: true, reminded: true, courseId: null, courseTitle: null },
  { id: "e-5", title: "Quiz tổng kết chương 3: Pandas cơ bản", kind: "quiz", startsAt: at(now, 2940), endsAt: at(now, 2985), live: false, zoneId: "z-nhung", zoneTitle: "Phòng thí nghiệm Dữ liệu", ownerName: "Nguyễn Thị Hồng Nhung", canEnter: persona === "instructor", reminded: false, courseId: null, courseTitle: null },
];

// the service fills one channel to 150 before opening the next; a busy evening shows a second one
const PRESENCE: CampusPresence = { plaza: [{ channel: 1, roomId: "plaza-1", online: 95, capacity: 150 }] };
const PRESENCE_BUSY: CampusPresence = { plaza: [{ channel: 1, roomId: "plaza-1", online: 150, capacity: 150 }, { channel: 2, roomId: "plaza-2", online: 37, capacity: 150 }] };

function myZone(persona: string): MyCampusZone {
  const free = previewProposal("cmp-free");
  const zone = previewProposal("cmp-nozone") ? null : { ...zones(persona)[1], capacity: free ? 15 : 40 };
  return free
    ? { zone, plan: { host: true, capacity: 15, quizSessions: 2, eventsScheduled: 0, lectureHall: false, leaderboard: false }, usage: { quizSessions: 2, eventsScheduled: 0 }, stats: { learners: 38, quizGames: 2, avgPlayers: 9 }, canHost: true }
    : { zone, plan: { host: true, capacity: 40, quizSessions: 20, eventsScheduled: 4, lectureHall: true, leaderboard: true }, usage: { quizSessions: 7, eventsScheduled: 3 }, stats: { learners: 214, quizGames: 7, avgPlayers: 18 }, canHost: true };
}

// the seasons the campus service seeds (cinx/campus/drizzle/0008_seasons.sql), as the API returns them
const SEASONS: CampusSeason[] = [
  { code: "noel-2026", name: "Noel 2026", startsAt: "2026-12-14T17:00:00.000Z", endsAt: "2026-12-31T17:00:00.000Z", accessories: ["santa-hat", "antlers"] },
  { code: "tet-2027", name: "Tết Nguyên đán 2027", startsAt: "2027-01-26T17:00:00.000Z", endsAt: "2027-02-13T17:00:00.000Z", accessories: ["tet-turban", "mai-blossom"] },
  { code: "exam-2027", name: "Mùa thi tốt nghiệp THPT 2027", startsAt: "2027-05-14T17:00:00.000Z", endsAt: "2027-06-12T17:00:00.000Z", accessories: ["grad-cap", "pencil"] },
  { code: "trung-thu-2027", name: "Tết Trung thu 2027", startsAt: "2027-09-04T17:00:00.000Z", endsAt: "2027-09-16T17:00:00.000Z", accessories: ["star-lantern", "rabbit-ears"] },
  { code: "noel-2027", name: "Noel 2027", startsAt: "2027-12-14T17:00:00.000Z", endsAt: "2027-12-31T17:00:00.000Z", accessories: ["santa-hat", "antlers"] },
];

/**
 * No season unless a flag `cmp-season-<code>` names one. "cmp-unlocked" unlocks the first of its accessories and keeps
 * an earlier season's one, to show an accessory that outlived its season.
 */
function season(): CampusSeasonNow {
  const current = SEASONS.find((s) => previewProposal(`cmp-season-${s.code}`)) ?? null;
  const unlocked = previewProposal("cmp-unlocked") ? [...(current ? [current.accessories[0]] : []), "pencil"] : [];
  return { season: current, unlocked: [...new Set(unlocked)] };
}

// friends on the campus (flags: "cmp-nofriends" none online, "cmp-friendsdown" the list fails); Thảo Vy stands near the
// Plaza's spawn, so the offline world shows her as in the viewer's room
const look = (top: string, hair = "short") => ({ skin: "#f1c27d", hair, hairColor: "#2b2027", top, bottom: "#2f3a56", accessory: "none" });
const FRIENDS = (now: Date): OnlineFriend[] => [
  { userId: "u-vy", name: "Thảo Vy", look: look("#f08fc0", "long"), status: "Tìm bạn học nhóm", activity: "plaza", since: at(now, -12), place: { kind: "plaza", id: "plaza-1", title: "", channel: 1, roomId: "plaza-1" }, at: { x: 3.5, z: 8 }, canJoin: true, reason: null },
  { userId: "u-khoa", name: "Phan Đăng Khoa", look: look("#4f8fe8"), status: "Đang ôn thi", activity: "quiz", since: at(now, -25), place: { kind: "zone", id: "z-lan", title: "Khu của cô Lan", channel: null, roomId: "zone-lan" }, at: { x: -13, z: -3 }, canJoin: true, reason: null },
  { userId: "u-chi", name: "Lan Chi", look: look("#55b86a", "bun"), status: "Đang tập trung, nhắn sau nhé", activity: "session", since: at(now, -40), place: { kind: "club", id: "cl-ielts", title: "IELTS 7.0 mỗi ngày", channel: null, roomId: "club-ielts" }, at: { x: 12, z: 13.5 }, canJoin: true, reason: null },
  { userId: "u-quan", name: "Trịnh Bảo Quân", look: look("#8b6cf0", "spiky"), status: "", activity: "lecture", since: at(now, -8), place: { kind: "zone", id: "z-minh", title: "Khu của thầy Minh", channel: null, roomId: "zone-minh" }, at: { x: 13, z: -6 }, canJoin: false, reason: "no-course" },
  { userId: "u-ngoc", name: "Bảo Ngọc", look: look("#f4b942", "curly"), status: "Rảnh, ghé chơi nha", activity: "plaza", since: at(now, -3), place: { kind: "plaza", id: "plaza-2", title: "", channel: 2, roomId: "plaza-2" }, at: { x: -6, z: 2 }, canJoin: true, reason: null },
];

// the viewer's own status and visibility, changed by PUT in this preview session
const myPresence: CampusPresencePrefs = { status: "Ôn React tuần 4", hidden: false };

export function campusRoutes({ persona, state, now }: FixtureContext): FixtureRoute[] {
  if (state === "loading") return [{ path: /^\/campus\//, reply: () => "never" }];
  if (state === "error") return [{ path: /^\/campus\//, reply: () => problem(503, "Campus đang bảo trì") }];
  const empty = state === "empty";
  return [
    { method: "GET", path: "/campus/presence", reply: () => ok(empty ? { plaza: [] } : previewProposal("cmp-busy") ? PRESENCE_BUSY : PRESENCE) },
    { method: "GET", path: "/campus/zones", reply: () => ok(empty ? [] : zones(persona)) },
    { method: "GET", path: "/campus/events", reply: () => ok(empty ? [] : events(now, persona).map((e) => ({ ...e, reminded: bells.get(e.id) ?? e.reminded }))) },
    { method: "GET", path: "/campus/zones/mine/lessons", reply: () => ok({ courses: [
      { courseId: "c-react", title: "React từ con số 0", lessons: [{ lessonId: "l4", title: "Bài 4: useEffect và vòng đời", durationSec: 840 }, { lessonId: "l7", title: "Bài 7: React Router", durationSec: 1020 }] },
      { courseId: "c-data", title: "SQL cho người mới", lessons: [{ lessonId: "l2", title: "Bài 2: JOIN nhiều bảng", durationSec: 960 }] },
    ] }) },
    { method: "GET", path: "/campus/seasons/current", reply: () => ok(season()) },
    { method: "GET", path: "/campus/friends/online", reply: () => (previewProposal("cmp-friendsdown") ? problem(502, "The friends list could not be read") : ok(empty || previewProposal("cmp-nofriends") ? [] : FRIENDS(now))) },
    { method: "GET", path: "/campus/me/presence", reply: () => ok(empty ? { status: "", hidden: false } : myPresence) },
    { method: "PUT", path: "/campus/me/presence", reply: (req) => (Object.assign(myPresence, req.body as object), { status: 204 }) },
    { method: "GET", path: "/campus/zones/mine", reply: () => ok(empty ? { ...myZone(persona), zone: null } : myZone(persona)) },
    { method: "PUT", path: "/campus/zones/mine", reply: (req) => ok({ ...zones(persona)[1], ...(req.body as object) }) },
    { method: "POST", path: "/campus/events", reply: (req) => ok({ ...events(now, persona)[1], id: "e-new", ...(req.body as object) }) },
    { method: "DELETE", path: /^\/campus\/events\/[^/]+$/, reply: () => ok(null) },
    { method: "PUT", path: /^\/campus\/events\/([^/]+)\/reminder$/, reply: (_req, m) => (bells.set(m![1], true), { status: 204 }) },
    { method: "DELETE", path: /^\/campus\/events\/([^/]+)\/reminder$/, reply: (_req, m) => (bells.set(m![1], false), { status: 204 }) },
  ];
}
