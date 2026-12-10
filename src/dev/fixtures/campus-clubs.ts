import { previewProposal } from "@/shared/config/preview";
import type { CampusClub, ClubDraft, ClubPlan, MyClubs } from "@/shared/types/campus-club";
import { ok, problem } from "./envelope";
import type { FixtureContext, FixtureRoute } from "./types";

// The learner owns two clubs on Plus; six public clubs and one private club they joined.
// flags: "cmp-club-free" (Free: one club, used up; quiz used up; no lecture), "cmp-club-max" (Max: private clubs, no quiz cap),
// "cmp-club-locked" (the private club is listed but the learner cannot enter it yet).
// Codes: "MEO2X7QK" joins the private club, anything else is `club-code`. Writes last for the page view.

const ago = (now: Date, minutes: number) => new Date(now.getTime() - minutes * 60_000).toISOString();
const ME = "u-learner";
const MY_NAME = "Trần Minh Anh";

const PLANS: Record<"free" | "plus" | "max", ClubPlan> = {
  free: { create: 1, capacity: 10, quizPerDay: 5, lecture: false, private: false },
  plus: { create: 3, capacity: 30, quizPerDay: 100, lecture: true, private: false },
  max: { create: 10, capacity: 80, quizPerDay: null, lecture: true, private: true },
};

function tier() {
  return previewProposal("cmp-club-free") ? "free" : previewProposal("cmp-club-max") ? "max" : "plus";
}

function codeProblem(status: number, code: string, title: string) {
  const reply = problem(status, title);
  return { ...reply, body: { ...reply.body, code } };
}

const store = { created: [] as CampusClub[], edits: new Map<string, Partial<CampusClub>>(), archived: new Set<string>(), code: new Map<string, string>(), joined: false };

function baseClubs(now: Date): CampusClub[] {
  const plan = PLANS[tier()];
  const own = (c: Omit<CampusClub, "ownerId" | "ownerName" | "mine" | "canEnter" | "capacity">): CampusClub => ({ ...c, ownerId: ME, ownerName: MY_NAME, mine: true, canEnter: true, capacity: plan.capacity });
  const other = (c: Omit<CampusClub, "mine" | "canEnter" | "privacy"> & { privacy?: CampusClub["privacy"] }): CampusClub => ({ privacy: "public", mine: false, canEnter: true, ...c });
  const mine = [
    own({ id: "cl-react-dem", title: "Hội React buổi tối", subtitle: "Cùng làm bài tập React và hỏi đáp sau giờ làm", privacy: tier() === "max" ? "private" : "public", template: "study", online: 4, members: 23, createdAt: ago(now, 60 * 24 * 12) }),
    own({ id: "cl-tra-sua", title: "Trà sữa và SQL", subtitle: "Góc tán gẫu cho người mới học dữ liệu", privacy: "public", template: "lounge", online: 0, members: 9, createdAt: ago(now, 60 * 24 * 3) }),
  ].slice(0, tier() === "free" ? 1 : 2);
  const others = [
    other({ id: "cl-ielts", title: "IELTS 7.0 mỗi ngày", subtitle: "Luyện nói theo cặp, 20 phút mỗi tối", ownerId: "u-ha", ownerName: "Ngô Thu Hà", template: "study", capacity: 30, online: 18, members: 142, createdAt: ago(now, 60 * 24 * 40) }),
    other({ id: "cl-python", title: "Python cho dân văn phòng", subtitle: "Tự động hoá Excel, email và báo cáo", ownerId: "u-khoa", ownerName: "Phan Đăng Khoa", template: "study", capacity: 80, online: 37, members: 310, createdAt: ago(now, 60 * 24 * 21) }),
    other({ id: "cl-quiz", title: "Đấu trường JavaScript", subtitle: "Quiz nhanh mỗi tối thứ Năm, ai cũng chơi được", ownerId: "u-long", ownerName: "Vũ Hải Long", template: "arena", capacity: 30, online: 30, members: 96, createdAt: ago(now, 60 * 24 * 9) }),
    other({ id: "cl-ux", title: "Cà phê UX", subtitle: "Góp ý portfolio và chia sẻ tài liệu hay", ownerId: "u-thu", ownerName: "Đặng Hoài Thu", template: "lounge", capacity: 10, online: 3, members: 27, createdAt: ago(now, 60 * 24 * 5) }),
    other({ id: "cl-data", title: "Thử thách dữ liệu 30 ngày", subtitle: "Mỗi ngày một bài Pandas, chấm chéo cho nhau", ownerId: "u-nhi", ownerName: "Lý Yến Nhi", template: "arena", capacity: 30, online: 0, members: 54, createdAt: ago(now, 60 * 24 * 15) }),
    other({ id: "cl-java", title: "Java Spring buổi sáng", subtitle: "Đọc code cùng nhau trước giờ làm", ownerId: "u-tuan", ownerName: "Đỗ Minh Tuấn", template: "study", capacity: 10, online: 2, members: 15, createdAt: ago(now, 60 * 24 * 2) }),
    other({ id: "cl-kin", title: "Nhóm ôn thi AWS", subtitle: "Nhóm kín, ôn đề SAA cùng nhau", ownerId: "u-quan", ownerName: "Trịnh Bảo Quân", privacy: "private", template: "study", capacity: 30, online: 6, members: 12, createdAt: ago(now, 60 * 24 * 20) }),
  ];
  const locked = previewProposal("cmp-club-locked") && !store.joined;
  return [...store.created, ...mine, ...others.map((c) => (c.id === "cl-kin" && locked ? { ...c, canEnter: false } : c))]
    .filter((c) => !store.archived.has(c.id))
    .map((c) => ({ ...c, ...store.edits.get(c.id) }));
}

function myClubs(now: Date): MyClubs {
  const t = tier();
  const clubs = baseClubs(now).filter((c) => c.mine).map((c) => (c.privacy === "private" ? { ...c, inviteCode: store.code.get(c.id) ?? "LAN7Q2KX" } : c));
  return { clubs, plan: PLANS[t], usage: { quizToday: t === "free" ? 5 : 3 } };
}

export function campusClubRoutes({ state, now }: FixtureContext): FixtureRoute[] {
  if (state === "loading") return [{ path: /^\/campus\/clubs/, reply: () => "never" }];
  if (state === "error") return [{ path: /^\/campus\/clubs/, reply: () => problem(503, "Campus đang bảo trì") }];
  const empty = state === "empty";
  const find = (id: string) => baseClubs(now).find((c) => c.id === id);
  return [
    { method: "GET", path: "/campus/clubs", reply: () => ok(empty ? [] : baseClubs(now)) },
    { method: "GET", path: "/campus/clubs/mine", reply: () => ok(empty ? { ...myClubs(now), clubs: [] } : myClubs(now)) },
    {
      method: "POST", path: "/campus/clubs",
      reply: (req) => {
        const body = req.body as ClubDraft;
        const mine = myClubs(now);
        if (!empty && mine.clubs.length >= mine.plan.create) return codeProblem(403, "club-limit", "Club limit reached");
        if (body.privacy === "private" && !mine.plan.private) return codeProblem(403, "club-private", "Plan lacks private clubs");
        if (!body.title.trim() || body.title.length > 48 || body.subtitle.length > 120 || /\bngu\b/i.test(body.title)) return codeProblem(422, "club-name", "Invalid club name");
        const club: CampusClub = { id: `cl-new-${store.created.length + 1}`, ...body, ownerId: ME, ownerName: MY_NAME, capacity: mine.plan.capacity, online: 0, members: 0, canEnter: true, mine: true, createdAt: now.toISOString() };
        store.created.unshift(club);
        return ok(club);
      },
    },
    { method: "POST", path: "/campus/clubs/join", reply: (req) => {
      if ((req.body as { code: string }).code !== "MEO2X7QK") return codeProblem(404, "club-code", "Unknown code");
      store.joined = true;
      return ok(find("cl-kin"));
    } },
    { method: "POST", path: /^\/campus\/clubs\/([^/]+)\/code$/, reply: (req) => {
      const code = Math.random().toString(36).slice(2, 10).toUpperCase().padEnd(8, "X");
      store.code.set(req.path.split("/")[3], code);
      return ok({ code });
    } },
    { method: "GET", path: /^\/campus\/clubs\/([^/]+)\/lessons$/, reply: () => (PLANS[tier()].lecture ? ok({ courses: [{ courseId: "c-react", title: "React từ con số 0", lessons: [{ lessonId: "l4", title: "useEffect và vòng đời", durationSec: 840 }] }] }) : problem(403, "Plan lacks lecture")) },
    { method: "PATCH", path: /^\/campus\/clubs\/([^/]+)$/, reply: (req, m) => {
      store.edits.set(m![1], { ...store.edits.get(m![1]), ...(req.body as Partial<CampusClub>) });
      return ok(find(m![1]));
    } },
    { method: "DELETE", path: /^\/campus\/clubs\/([^/]+)$/, reply: (_req, m) => {
      store.archived.add(m![1]);
      return { status: 204 };
    } },
  ];
}
