import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { QueryClient, QueryClientProvider, type QueryKey } from "@tanstack/react-query";
import { CoursesActionBar } from "@/features/catalog/components/courses/CoursesActionBar";
import { CoursesFilterSheet } from "@/features/catalog/components/courses/CoursesFilterSheet";
import { CoursesFilterSidebar } from "@/features/catalog/components/courses/CoursesFilterSidebar";
import { CoursesSortForm } from "@/features/catalog/components/courses/CoursesSortForm";
import { ViewToggle } from "@/features/catalog/components/courses/ViewToggle";
import type { CatalogState, CatalogView, SortKey } from "@/features/catalog/components/courses/catalogUrl";
import { HeroSky } from "@/features/catalog/components/landing/HeroSky";
import { createSkyClock } from "@/features/catalog/components/landing/sky/clock";
import { PaymentMethods } from "@/features/checkout/components/PaymentMethods";
import type { PaymentMethod } from "@/features/checkout/lib/payment";
import { LibraryBar } from "@/features/my-learning/components/LibraryBar";
import type { LibraryTab } from "@/features/my-learning/lib/my-learning-data";
import { PathPanel } from "@/features/paths/components/PathPanel";
import type { Selection } from "@/features/paths/lib/paths-data";
import { CycleSwitch } from "@/features/plans/components/CycleSwitch";
import { PlanCards } from "@/features/plans/components/PlanCards";
import { PlanCompare } from "@/features/plans/components/PlanCompare";
import { recommendedOf, savingPercent, type ActionContext, type Cycle } from "@/features/plans/lib/plans";
import { InVideoQuestion } from "@/features/player/components/InVideoQuestion";
import { PlayerJourney } from "@/features/player/components/PlayerJourney";
import { QuizQuestion } from "@/features/player/components/quiz/QuizQuestion";
import { defaultAnswer, type QuizAnswer } from "@/features/player/components/quiz/quiz-answers";
import { LearningProfileFields } from "@/features/profile/components/LearningProfileFields";
import { ProfileForm } from "@/features/profile/components/ProfileForm";
import { ProfileMenu } from "@/features/profile/components/ProfileMenu";
import type { ProfileTab } from "@/features/profile/lib/profile-data";
import { useMenuGroups } from "@/features/profile/lib/use-menu-groups";
import { useProfileEditor } from "@/features/profile/lib/use-profile-editor";
import { PlanFields } from "@/features/week/components/PlanFields";
import { WeekStrip } from "@/features/week/components/WeekStrip";
import type { LearningProfileAnswers, UserDto } from "@/shared/types";
import type { UpsertStudyPlan } from "@/shared/types/study-plan";
import { BottomSheet } from "@/shared/ui/learn/BottomSheet";
import * as M from "./learner";

const noop = () => {};
const noopAsync = async () => "wrong" as const;

/** Query data a specimen starts with; `errors` are keys put in the error state. */
export type Seed = { data?: [QueryKey, unknown][]; errors?: QueryKey[] };

/** A client that never fetches on its own: queries read only what the specimen seeds (an unseeded one stays pending). */
function mockClient(seed: Seed) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { enabled: false, staleTime: Infinity, gcTime: Infinity, retry: false, retryOnMount: false, refetchOnMount: false, refetchOnWindowFocus: false, refetchOnReconnect: false },
      mutations: { retry: false },
    },
  });
  for (const [key, value] of seed.data ?? []) client.setQueryData(key, value);
  for (const key of seed.errors ?? []) {
    client.getQueryCache().build(client, { queryKey: key }).setState({ status: "error", error: new Error("Không tải được (mẫu)"), fetchStatus: "idle", errorUpdatedAt: 1 });
  }
  return client;
}

/** A local QueryClient per specimen, so mock data never reaches the app's cache. */
export function Mock({ seed = {}, children }: { seed?: Seed; children: ReactNode }) {
  const [client] = useState(() => mockClient(seed));
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

/** Fixed children are placed against this box (a transformed ancestor is their containing block), so they stay in the stage. */
export function FixedBox({ height, children, style }: { height: number; children: ReactNode; style?: CSSProperties }) {
  return <div style={{ position: "relative", height, overflow: "hidden", transform: "translateZ(0)", borderRadius: 10, background: "var(--color-canvas)", ...style }}>{children}</div>;
}

/** The landing's own scope: its CSS lives under .ld. */
export function Landing({ sky = "day", children }: { sky?: "day" | "dusk" | "night"; children: ReactNode }) {
  return <div className="ld font-learn text-fg" data-sky={sky} data-mode="still" style={{ minHeight: 0 }}>{children}</div>;
}

export function HeroSkyDemo() {
  const [clock] = useState(createSkyClock);
  return <HeroSky clock={clock} />;
}

export function WeekStripDemo({ moved }: { moved?: Record<string, number> }) {
  const [selected, setSelected] = useState(M.TODAY);
  return <WeekStrip days={M.WEEK} today={M.TODAY} selected={selected} moved={moved} onSelect={setSelected} />;
}

export function PlanFieldsDemo({ initial, pathTitle, courses }: { initial: UpsertStudyPlan; pathTitle?: string | null; courses: { id: string; title: string }[] }) {
  const [value, setValue] = useState(initial);
  return <PlanFields value={value} onChange={setValue} pathTitle={pathTitle} courses={courses} />;
}

export function CatalogDemo({ initial, total }: { initial: CatalogState; total?: number }) {
  const [state, setState] = useState(initial);
  return <CoursesActionBar state={state} categories={M.CATEGORIES} total={total} searchMode={Boolean(state.query)} searchPlaceholder="Tìm khoá học, giảng viên…" onChange={setState} onOpenFilters={noop} />;
}

export function FiltersDemo() {
  const [state, setState] = useState<CatalogState>(M.CATALOG_FILTERED);
  return <CoursesFilterSidebar state={state} categories={M.CATEGORIES} totalCount={238} onChange={setState} />;
}

export function FilterSheetDemo() {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<CatalogState>(M.CATALOG_STATE);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex h-10 items-center rounded-xl bg-surface px-3.5 text-sm font-bold text-fg shadow-[inset_0_0_0_1.5px_var(--color-line-strong)]">
        Mở bộ lọc (sheet)
      </button>
      <CoursesFilterSheet open={open} onClose={() => setOpen(false)} state={state} categories={M.CATEGORIES} totalCount={238} total={42} onChange={setState} />
    </>
  );
}

export function SortDemo() {
  const [sort, setSort] = useState<SortKey>("enrollmentCount,desc");
  const [view, setView] = useState<CatalogView>("grid");
  return (
    <div className="flex flex-wrap items-center gap-3">
      <CoursesSortForm value={sort} onChange={setSort} />
      <ViewToggle value={view} onChange={setView} />
    </div>
  );
}

export function BottomSheetDemo() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex h-10 items-center rounded-xl bg-brand px-4 text-sm font-extrabold text-on-brand">Mở bottom sheet</button>
      <BottomSheet open={open} onClose={() => setOpen(false)} label="Bộ lọc khoá học">
        <div className="p-5 font-learn">
          <h2 className="m-0 text-lg font-extrabold text-fg">Nội dung trong sheet</h2>
          <p className="text-sm text-fg-muted">Vuốt tay cầm xuống, bấm Esc hoặc bấm nền tối để đóng.</p>
          <button type="button" onClick={() => setOpen(false)} className="inline-flex h-10 items-center rounded-xl bg-soft px-4 text-sm font-bold text-fg">Đóng</button>
        </div>
      </BottomSheet>
    </>
  );
}

const JOURNEY_DONE = new Set(["l1", "l2", "l3", "l4"]);
const JOURNEY_ITEMS = new Map([["l4", { itemId: "l4", isCompleted: true, isPassed: true, score: 8.5 }], ["l11", { itemId: "l11", isCompleted: true, isPassed: false, score: 3 }]]);
const JOURNEY_LOCKS = new Map([["l8", ["l7"]], ["l12", ["l10", "l11"]], ["l13", ["l12"]]]);

export function JourneyDemo({ sheet = false }: { sheet?: boolean }) {
  const [current, setCurrent] = useState("l5");
  return (
    <div style={{ width: 300, height: 560, overflow: "hidden" }}>
      <PlayerJourney chapters={M.CHAPTERS} currentId={current} completed={JOURNEY_DONE} items={JOURNEY_ITEMS} locks={JOURNEY_LOCKS} onClose={() => undefined} onOpen={setCurrent} progress={{ done: JOURNEY_DONE.size, total: M.LESSONS.length, percent: Math.round((JOURNEY_DONE.size / M.LESSONS.length) * 100) }} inSheet={sheet} />
    </div>
  );
}

/** Picks the first option and answers wrong once, so the shake and the "chưa đúng" line show. */
export function WrongAnswerDemo() {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = box.current;
    if (!root) return;
    root.querySelector<HTMLButtonElement>("[role=radio]")?.click();
    const timer = window.setTimeout(() => {
      const buttons = root.querySelectorAll<HTMLButtonElement>("button");
      buttons[buttons.length - 1]?.click();
    }, 80);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <div ref={box} className="relative aspect-video overflow-hidden rounded-xl bg-ink">
      <InVideoQuestion question={M.VIDEO_SINGLE} index={1} total={3} atSeconds={312} onAnswer={noopAsync} onRewind={noop} />
    </div>
  );
}

export function QuizQuestionDemo({ index }: { index: number }) {
  const question = M.QUIZ_QUESTIONS[index];
  const [value, setValue] = useState<QuizAnswer>(() => defaultAnswer(question));
  return (
    <div className="flex flex-col gap-3 font-learn">
      <b className="text-base font-extrabold text-fg">{question.questionText}</b>
      <QuizQuestion question={question} value={value} onChange={setValue} />
    </div>
  );
}

export function CycleDemo() {
  const [cycle, setCycle] = useState<Cycle>("year");
  return <CycleSwitch value={cycle} onChange={setCycle} savingPercent={savingPercent(M.PLANS)} />;
}

/** The plan cards and the comparison under them, sharing one cycle switch, as `/plans` lays them out. */
export function PlanCardsDemo({ ctx, compare = false }: { ctx: ActionContext; compare?: boolean }) {
  const [cycle, setCycle] = useState<Cycle>("month");
  const featured = recommendedOf(M.PLANS);
  return (
    <div className="flex flex-col gap-6 font-learn">
      <CycleSwitch value={cycle} onChange={setCycle} savingPercent={savingPercent(M.PLANS)} />
      {compare ? (
        <PlanCompare plans={M.PLANS} cycle={cycle} ctx={ctx} featured={featured} title="So sánh chi tiết" onAction={noop} />
      ) : (
        <PlanCards plans={M.PLANS} cycle={cycle} ctx={ctx} featured={featured} onAction={noop} />
      )}
    </div>
  );
}

export function LibraryBarDemo() {
  const [tab, setTab] = useState<LibraryTab>("doing");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("recent");
  const [view, setView] = useState<"grid" | "list">("grid");
  return (
    <LibraryBar
      tab={tab}
      onTab={setTab}
      counts={{ all: 12, doing: 4, new: 3, done: 5, certificates: 0 }}
      query={query}
      onQuery={setQuery}
      sort={sort}
      sorts={[{ value: "recent", label: "Học gần đây" }, { value: "title", label: "Tên A–Z" }, { value: "progress", label: "Tiến độ" }]}
      onSort={setSort}
      view={tab === "certificates" ? undefined : view}
      onView={setView}
    />
  );
}

export function ProfileMenuDemo({ list = false }: { list?: boolean }) {
  const [tab, setTab] = useState<ProfileTab>("notifications");
  const groups = useMenuGroups(3);
  return <div style={{ maxWidth: 340 }}><ProfileMenu groups={groups} current={list ? null : tab} onTab={setTab} list={list} /></div>;
}

export function ProfileFormDemo({ user }: { user: UserDto }) {
  const editor = useProfileEditor(user);
  return <ProfileForm editor={editor} me={user} onPickPhoto={() => undefined} />;
}

export function LearningFieldsDemo() {
  const [value, setValue] = useState<LearningProfileAnswers>({ goal: "SKILL_UP", minutesPerDay: 30 });
  return <LearningProfileFields value={value} onChange={setValue} />;
}

export function PaymentDemo() {
  const [method, setMethod] = useState<PaymentMethod>("vnpay");
  return <PaymentMethods value={method} onChange={setMethod} />;
}

export function PathPanelDemo({ folded: startFolded, loading, empty }: { folded?: boolean; loading?: boolean; empty?: boolean }) {
  const [folded, setFolded] = useState(Boolean(startFolded));
  const [selected, setSelected] = useState<Selection>({ kind: "path", id: "p1" });
  return (
    <div style={{ width: folded ? 96 : 340, height: 520, display: "grid" }}>
      <PathPanel
        paths={empty ? [] : M.LEARNING_PATHS}
        drafts={empty ? [] : M.DRAFTS}
        covers={M.PATH_COVERS}
        selected={selected}
        folded={folded}
        loading={Boolean(loading)}
        currentMeta="Tuần 3/12 · về đích 28/12"
        onSelect={setSelected}
        onFold={() => setFolded((f) => !f)}
        onCreate={noop}
      />
    </div>
  );
}
