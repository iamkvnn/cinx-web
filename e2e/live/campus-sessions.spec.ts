import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { accounts, api, signIn, unique } from "../support/live";

const me = accounts("main");
const SHOTS = process.env.E2E_SHOTS;

// a context left open stays in the room and would receive the next case's invite
const opened: BrowserContext[] = [];
test.afterEach(async () => {
  for (const c of opened.splice(0)) await c.close();
});

async function learner(browser: Browser, email: string) {
  const context = await browser.newContext();
  opened.push(context);
  // the 2D view, chosen up front: left alone, a slow machine switches to it mid-visit, which reconnects the room
  await context.addInitScript(() => localStorage.setItem("cinx.campus.view", "flat"));
  const page = await context.newPage();
  await signIn(page, email, me.password);
  return page;
}

/** The viewer's club, made once: a free plan owns one, so a second run reuses it. */
async function ownClub(page: Page, request: Parameters<typeof api>[1]) {
  const call = await api(page, request);
  const mine = (await (await call.get("/campus/clubs/mine")).json()) as { data: { clubs: { id: string; mine?: boolean; ownerId?: string }[] } };
  const kept = mine.data.clubs.find((c) => c.mine);
  if (kept) return kept.id;
  const made = await call.post("/campus/clubs", { title: unique("CLB phiên"), subtitle: "Thử phiên học chung", template: "study", privacy: "public" });
  expect(made.ok(), await made.text()).toBe(true);
  return ((await made.json()) as { data: { id: string } }).data.id;
}

const panel = (page: Page) => page.getByRole("button", { name: "Phiên đang mở" });

test("CS-01 two learners open, join, chat in and leave a session in a club", async ({ browser, request }) => {
  const a = await learner(browser, me.learners[0]);
  const b = await learner(browser, me.learners[1]);
  const clubId = await ownClub(a, request);
  const title = unique("Ôn bài");

  await a.goto(`/campus?zone=${clubId}`);
  await b.goto(`/campus?zone=${clubId}`);
  await expect(panel(a)).toBeVisible({ timeout: 60_000 });
  await expect(panel(b)).toBeVisible({ timeout: 60_000 });

  // A opens a session
  await panel(a).click();
  await a.getByRole("button", { name: "Mở phiên" }).click();
  const form = a.getByRole("dialog");
  await form.getByLabel("Tên phiên").fill(title);
  await form.getByRole("button", { name: "Mở phiên" }).click();
  await expect(a.getByText(title).first()).toBeVisible();
  await expect(a.getByText("1 người")).toBeVisible();

  // B sees it listed and joins
  await panel(b).click();
  await expect(b.getByText(title)).toBeVisible();
  await b.getByRole("button", { name: "Tham gia" }).first().click();
  await expect(b.getByText("2 người")).toBeVisible();
  await expect(a.getByText("2 người")).toBeVisible();

  // a line from A reaches B, and only the session
  const line = unique("xin chào");
  await a.getByPlaceholder("Nhắn trong phiên…").fill(line);
  await a.getByRole("tabpanel", { name: "Trò chuyện" }).getByRole("button", { name: "Gửi" }).click();
  await expect(b.getByText(line)).toBeVisible();
  if (SHOTS) {
    await a.screenshot({ path: `${SHOTS}/live-session-owner.png` });
    await b.screenshot({ path: `${SHOTS}/live-session-member.png` });
  }

  // switching view rebuilds B's world, not B's place in the room: the session and its chat are untouched
  await b.getByRole("button", { name: "Toàn cảnh" }).click();
  await expect(b.getByRole("button", { name: "Toàn cảnh" })).toHaveAttribute("aria-pressed", "true");
  await expect(b.getByText(line)).toBeVisible();
  await expect(b.getByText("2 người")).toBeVisible();
  await expect(a.getByText("2 người")).toBeVisible();

  // B leaves; A is alone again; then A leaves and the list is empty for B
  await b.getByRole("button", { name: "Rời phiên" }).first().click();
  await expect(a.getByText("1 người")).toBeVisible();
  await expect(b.getByText(title)).toBeVisible();
  await a.getByRole("button", { name: "Rời phiên" }).first().click();
  await expect(b.getByText("Chưa ai mở phiên").first()).toBeVisible();
});

test("CS-02 a lesson from the player is pinned to a new session and opens in the frame on the learner's account", async ({ browser, request }) => {
  const a = await learner(browser, me.learners[0]);
  const call = await api(a, request);
  const courses = ((await (await call.get("/learning/my-courses")).json()) as { data: { courseId: string }[] }).data;
  test.skip(!courses.length, "the learner holds no course to pin a lesson from");
  const courseId = courses[0].courseId;
  const outline = ((await (await call.get(`/courses/${courseId}/curriculum`)).json()) as { data: { sections: { lessons: { id: string; title: string }[] }[] } }).data;
  const lesson = outline.sections.flatMap((s) => s.lessons)[0];
  const clubId = await ownClub(a, request);
  // counts what the world draws, to see it stop behind the lesson
  await a.context().addInitScript(() => {
    const w = window as unknown as { __draws: number };
    w.__draws = 0;
    for (const P of [WebGL2RenderingContext.prototype, WebGLRenderingContext.prototype] as unknown as Record<string, (...a: unknown[]) => unknown>[]) {
      for (const k of ["drawElements", "drawArrays"]) {
        const f = P[k];
        P[k] = function (this: unknown, ...a: unknown[]) { w.__draws++; return f.apply(this, a); };
      }
    }
    const fill = CanvasRenderingContext2D.prototype.fillRect;
    CanvasRenderingContext2D.prototype.fillRect = function (...a) { w.__draws++; return fill.apply(this, a); };
  });
  const drawsIn = async (ms: number) => {
    const before = await a.evaluate(() => (window as unknown as { __draws: number }).__draws);
    await a.waitForTimeout(ms);
    return (await a.evaluate(() => (window as unknown as { __draws: number }).__draws)) - before;
  };

  // from the lesson in the player: one place is a link, several a menu that names the club
  await a.goto(`/learning/${courseId}?lessonId=${lesson.id}`);
  const entry = a.getByRole("link", { name: "Học cùng ở campus" }).or(a.getByRole("button", { name: "Học cùng ở campus" }));
  await entry.click({ timeout: 30_000 });
  const viaMenu = a.getByRole("menuitem").and(a.locator(`a[href*="zone=${clubId}"]`));
  if (await viaMenu.isVisible().catch(() => false)) await viaMenu.click();
  await expect(a).toHaveURL(new RegExp(`/campus\\?zone=${clubId}&course=${courseId}&lesson=${lesson.id}`));
  // the session opens by itself with the lesson pinned
  await expect(a.getByText("Học cùng nhau").first()).toBeVisible({ timeout: 60_000 });
  await a.getByRole("tab", { name: /Bài học/ }).click();
  await expect(a.getByText(lesson.title).first()).toBeVisible();

  // the lesson is the real player, signed in, without the app's own chrome
  await a.getByRole("button", { name: "Học bài này" }).click();
  const frame = a.frameLocator("iframe");
  await expect(frame.getByText("Nội dung khoá").first()).toBeVisible({ timeout: 60_000 });
  await expect(frame.getByRole("link", { name: "Học tập" })).toHaveCount(0);
  await expect(a.getByRole("link", { name: "Mở tab mới" })).toHaveAttribute("href", `/learning/${courseId}?lessonId=${lesson.id}`);
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/live-lesson-frame.png` });
  // the world behind the frame is not drawn; the frame's own page draws nothing on a canvas of the parent
  expect(await drawsIn(1000)).toBe(0);

  // the campus tab is still signed in after the frame loaded, and the world draws again
  await a.getByRole("button", { name: "Đóng bài học" }).click();
  await expect(a.getByText("1 người")).toBeVisible();
  expect(await drawsIn(1000)).toBeGreaterThan(0);
  await a.getByRole("button", { name: "Rời phiên" }).first().click();
});

test("CS-03 an invite from a person's menu opens a private session of two that the room does not list", async ({ browser, request }) => {
  const a = await learner(browser, me.learners[0]);
  const b = await learner(browser, me.learners[1]);
  const c = await learner(browser, me.learners[2]);
  const clubId = await ownClub(a, request);
  for (const p of [a, b, c]) await p.goto(`/campus?zone=${clubId}`);
  for (const p of [a, b, c]) await expect(panel(p)).toBeVisible({ timeout: 60_000 });

  // A invites whoever stands nearby; they all stand at the gate, so the one invited is found by who gets the card
  await a.getByRole("button", { name: "Mọi người" }).click();
  await a.getByRole("button", { name: /^Tuỳ chọn/ }).first().click();
  await a.getByRole("menuitem", { name: "Mời học riêng" }).click();
  const invited = await Promise.race([b, c].map(async (p) => {
    await p.getByRole("button", { name: "Vào học" }).waitFor({ timeout: 20_000 });
    return p;
  }));
  const other = invited === b ? c : b;
  await invited.getByRole("button", { name: "Vào học" }).click();
  await expect(a.getByText(/^Học riêng với/).first()).toBeVisible();
  await expect(invited.getByText(/^Học riêng với/).first()).toBeVisible();
  if (SHOTS) await invited.screenshot({ path: `${SHOTS}/live-private.png` });

  // a private session cannot be joined again, so it surviving a view switch shows the room was never left
  await invited.getByRole("button", { name: "Toàn cảnh" }).click();
  await expect(invited.getByRole("button", { name: "Toàn cảnh" })).toHaveAttribute("aria-pressed", "true");
  await expect(invited.getByText(/^Học riêng với/).first()).toBeVisible();
  await expect(a.getByText("2 người")).toBeVisible();

  // the third person sees no session
  await panel(other).click();
  await expect(other.getByText("Chưa ai mở phiên").first()).toBeVisible();

  // it ends when either leaves
  await invited.getByRole("button", { name: "Rời phiên" }).first().click();
  await panel(a).click().catch(() => undefined);
  await expect(a.getByText(/^Học riêng với/)).toHaveCount(0);
});

test("CS-04 a new look reaches the room without leaving it", async ({ browser }) => {
  const a = await learner(browser, me.learners[0]);
  const b = await learner(browser, me.learners[1]);
  // no screen changes the look inside the world yet, so the two pages drive the app's own room link directly
  const enter = (page: Page) => page.evaluate(async () => {
    // the dev server's own modules, loaded in the page; the path is a variable so the test's compiler leaves it alone
    const load = (path: string) => import(/* @vite-ignore */ path) as Promise<Record<string, unknown>>;
    type Link = { travel: (area: string, zone: null, at: { x: number; z: number }) => void; on: (h: { joined: () => void }) => void; move: (x: number, z: number, ry: number, sitting: boolean) => void; roomId: () => string | null };
    const createLink = (await load("/src/features/campus/net/link.ts")).createLink as (o: unknown) => Link;
    const env = (await load("/src/shared/config/env.ts")).env as { campusUrl: string };
    const DEFAULT_LOOK = (await load("/src/features/campus/scene/look.ts")).DEFAULT_LOOK;
    const key = Object.keys(localStorage).concat(Object.keys(sessionStorage)).find((k) => k.startsWith("oidc.user:"))!;
    const token = (JSON.parse((localStorage.getItem(key) ?? sessionStorage.getItem(key))!) as { access_token: string }).access_token;
    const link = createLink({ endpoint: env.campusUrl, token: () => token, look: DEFAULT_LOOK, isClub: () => false });
    (window as unknown as { __link: Link }).__link = link;
    link.travel("plaza", null, { x: 0, z: 6 });
    await new Promise<void>((done) => link.on({ joined: () => done() }));
    // the Plaza shows a client only who is near where it last said it stood
    link.move(0.5, 6, 0, false);
    return { room: link.roomId() };
  });
  const [inA, inB] = [await enter(a), await enter(b)];
  expect(inB.room).toBe(inA.room);

  // the room's first state names the viewer a moment after the join
  const myId = (page: Page) => page.evaluate(() => (window as unknown as { __link: { myUserId: () => string | null } }).__link.myUserId());
  await expect.poll(() => myId(a)).not.toBeNull();
  const aId = await myId(a);
  const seen = () => b.evaluate((userId) => {
    const link = (window as unknown as { __link: { players: () => { userId: string; look: { outfit: string } }[] } }).__link;
    return link.players().find((p) => p.userId === userId)?.look.outfit ?? null;
  }, aId);
  await expect.poll(seen).toBe("tee");
  await a.evaluate(async () => {
    const path = "/src/features/campus/scene/look.ts";
    const { DEFAULT_LOOK } = (await import(/* @vite-ignore */ path)) as { DEFAULT_LOOK: object };
    (window as unknown as { __link: { setLook: (l: unknown) => void } }).__link.setLook({ ...DEFAULT_LOOK, outfit: "hoodie" });
  });
  await expect.poll(seen).toBe("hoodie");
  // the same connection: A's room is the one it entered
  expect(await a.evaluate(() => (window as unknown as { __link: { roomId: () => string | null } }).__link.roomId())).toBe(inA.room);
});
