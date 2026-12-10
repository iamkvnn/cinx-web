import { useEffect, useState, type ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { ApiError } from "@/shared/api/errors";
import type { CourseRole, InstructorCourseRow, SortDir } from "@/shared/types";
import { studioKeys } from "@/features/instructor/lib/studio-keys";
import type { KindCode } from "@/features/instructor/lib/kinds";
import { btn, panel, type ButtonVariant } from "@/features/instructor/ui/classes";
import { RevenueChart, type RevenueMode } from "@/features/instructor/overview/RevenueChart";
import type { ChartPoint } from "@/features/instructor/overview/overview-data";
import { MetricTabs, type Metric } from "@/features/instructor/course/overview/MetricTabs";
import { LearnerTable } from "@/features/instructor/course/learners/LearnerTable";
import { LearnerDrawer } from "@/features/instructor/course/learners/LearnerDrawer";
import { QuizTable } from "@/features/instructor/course/quizzes/QuizTable";
import { InboxQueue } from "@/features/instructor/inbox/InboxQueue";
import { InboxTopBar } from "@/features/instructor/inbox/InboxTopBar";
import { DoneLog } from "@/features/instructor/inbox/DoneLog";
import { filterGroups, sortGroups } from "@/features/instructor/inbox/inbox-data";
import { CourseRow } from "@/features/instructor/courses/CourseRow";
import { CourseTable } from "@/features/instructor/courses/CourseTable";
import { CourseFilterBar, type CourseFilters } from "@/features/instructor/courses/CourseFilterBar";
import { CertificateTable, type CertRowView } from "@/features/instructor/certificates/CertificateTable";
import { CourseFilterMenu } from "@/features/instructor/certificates/CourseFilterMenu";
import type { CertStatus } from "@/features/instructor/certificates/certificate-data";
import { NotificationRow } from "@/features/instructor/notifications/NotificationRow";
import { NotificationFilterRail } from "@/features/instructor/notifications/NotificationFilterRail";
import { NotificationToolbar } from "@/features/instructor/notifications/NotificationToolbar";
import type { NotifFilter } from "@/features/instructor/notifications/notification-data";
import { EditorTopBar, FocusBar } from "@/features/instructor/editor/EditorTopBar";
import { EditorContext, type EditorContextValue } from "@/features/instructor/editor/editor-context";
import type { FlatLesson } from "@/features/instructor/editor/editor-model";
import { AutosaveIndicator } from "@/features/instructor/editor/lib/AutosaveIndicator";
import { SaveTracker } from "@/features/instructor/editor/lib/save-tracker";
import { UploadTray } from "@/features/instructor/editor/lib/UploadTray";
import { UploadStore, type UploadJob } from "@/features/instructor/editor/lib/upload-store";
import { ToastStore } from "@/features/instructor/editor/lib/toast-store";
import { fromCourse, type CourseForm } from "@/features/instructor/editor/lib/course-form";
import { ReadinessRail } from "@/features/instructor/editor/rail/ReadinessRail";
import { TreeRow } from "@/features/instructor/editor/tree/TreeRow";
import { TreeFilter } from "@/features/instructor/editor/tree/TreeFilter";
import type { TreeFilterKind } from "@/features/instructor/editor/tree/tree-model";
import { Switch } from "@/features/instructor/editor/ui/fields";
import type { DotState } from "@/features/instructor/editor/ui/StatusGlyphs";
import { PreviewSwitch, TitleField, UploadCard } from "@/features/instructor/editor/lessons/LessonBits";
import { SaveBar, type SaveBarState } from "@/features/instructor/profile/SaveBar";
import { PrivateSection, PublicSection } from "@/features/instructor/profile/ProfileSections";
import type { ProfileDraft, ProfileErrors } from "@/features/instructor/profile/profile-model";
import { metrics, noErrors, noop, resolved, rowRevenue, tableFrame } from "./studio-fixtures";
import { seededClient, type Seed } from "./studio-query";
import * as m from "./studio-data";

// Stateful wrappers of the studio gallery: each holds the state its component expects from a page.

const NOW = m.GALLERY_NOW;

/** A QueryClient of its own, filled with the specimen's data, so the component never reaches the network. */
export function Seeded({ seeds, children }: { seeds: Seed[]; children: ReactNode }) {
  const [client] = useState(() => seededClient(seeds));
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

/** `transform` makes this box the containing block of `position: fixed` children (drawers, bulk bars, trays). */
export function Contained({ height, children }: { height: number; children: ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-xl bg-canvas shadow-[inset_0_0_0_1px_var(--color-line)]" style={{ height, transform: "translateZ(0)" }}>
      {children}
    </div>
  );
}

/** A button that mounts a portal dialog; the dialogs cover the viewport, so they open on demand. */
export function Opener({ label, variant = "ghost", render }: { label: string; variant?: ButtonVariant; render: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={btn(variant)} onClick={() => setOpen(true)}>{label}</button>
      {open ? render(() => setOpen(false)) : null}
    </>
  );
}

// ── save tracker in a fixed state ────────────────────────────────

export type TrackerState = "idle" | "savedToday" | "savedOld" | "saving" | "error" | "conflict";

/** A SaveTracker driven into one state with promises that never touch the network. */
function useMockTracker(state: TrackerState) {
  const [tracker] = useState(() => new SaveTracker(state === "savedToday" ? NOW - 20 * 60_000 : state === "savedOld" ? NOW - 3 * 86_400_000 : state === "idle" ? null : NOW - 60_000));
  useEffect(() => {
    if (state === "saving") void tracker.track("gallery", () => new Promise<never>(() => {})).catch(noop);
    if (state === "error") void tracker.track("gallery", () => Promise.reject(new Error("offline"))).catch(noop);
    if (state === "conflict") void tracker.track("gallery", () => Promise.reject(new ApiError(409, { code: "EDIT_CONFLICT" }))).catch(noop);
  }, [state, tracker]);
  return tracker;
}

export function IndicatorDemo({ state }: { state: TrackerState }) {
  return <AutosaveIndicator tracker={useMockTracker(state)} />;
}

export function TopBarDemo({ state, title, subtitle, withDelete = true }: { state: TrackerState; title: string; subtitle?: string; withDelete?: boolean }) {
  const tracker = useMockTracker(state);
  return <EditorTopBar title={title} subtitle={subtitle} tracker={tracker} onFocus={noop} onKeys={noop} onDelete={withDelete ? noop : undefined} onTree={noop} />;
}

export function FocusBarDemo() {
  const tracker = useMockTracker("savedToday");
  return <FocusBar title="Chuẩn hoá 1NF, 2NF, 3NF" subtitle="Video · Chương 3" tracker={tracker} onExit={noop} onNext={noop} />;
}

// ── editor context ───────────────────────────────────────────────

/** The course editor's context with mock stores; `locked` keeps every autosave off (nothing is sent). */
export function EditorMock({ children, locked = true }: { children: ReactNode; locked?: boolean }) {
  const [value] = useState<EditorContextValue>(() => ({
    courseId: "c-db",
    row: m.courseLive,
    course: m.editorCourse,
    published: true,
    curriculum: { courseId: "c-db", sections: [] },
    lessons: [],
    locked,
    canSubmit: true,
    readiness: m.readinessAlmost,
    readinessError: false,
    notes: [],
    tracker: new SaveTracker(NOW - 60_000),
    uploads: new UploadStore(),
    toasts: new ToastStore(),
    selection: null,
    openPage: noop,
    openLesson: noop,
    clearSelection: noop,
    refreshCurriculum: resolved,
    refreshCourse: resolved,
    refreshReadiness: noop,
  }));
  return <EditorContext.Provider value={value}>{children}</EditorContext.Provider>;
}

export function FormDemo({ initial, render }: { initial: Partial<CourseForm>; render: (form: CourseForm, onChange: (p: Partial<CourseForm>) => void) => ReactNode }) {
  const [form, setForm] = useState<CourseForm>(() => ({ ...fromCourse(m.editorCourse), ...initial }));
  return <>{render(form, (patch) => setForm((f) => ({ ...f, ...patch })))}</>;
}

// ── overview ─────────────────────────────────────────────────────

export function ChartDemo({ pts, empty = false, revenue = "ok", byMonth = false, initialMode = "gross" }: { pts: ChartPoint[]; empty?: boolean; revenue?: "ok" | "loading" | "error"; byMonth?: boolean; initialMode?: RevenueMode }) {
  const [mode, setMode] = useState<RevenueMode>(initialMode);
  return <RevenueChart points={pts} mode={mode} onModeChange={setMode} revenue={revenue} onRetryRevenue={noop} byMonth={byMonth} empty={empty} days={byMonth ? 365 : 30} onPickLonger={noop} />;
}

export function MetricDemo({ series, list = metrics, empty, notice }: { series: { date: string; value: number }[] | null; list?: Metric[]; empty?: ReactNode; notice?: ReactNode }) {
  const [selected, setSelected] = useState("learners");
  return <MetricTabs metrics={list} selected={selected} series={series} onSelect={setSelected} format={(v) => new Intl.NumberFormat("vi-VN").format(v)} counts empty={empty} notice={notice} />;
}

// ── inbox ────────────────────────────────────────────────────────

export function QueueDemo({ data = m.inbox, loading = false, error = false, initialCourse = "all", initialQuery = "", initialKind = null, locked = false }: { data?: typeof m.inbox | null; loading?: boolean; error?: boolean; initialCourse?: string; initialQuery?: string; initialKind?: KindCode | null; locked?: boolean }) {
  const [course, setCourse] = useState(initialCourse);
  const [kind, setKind] = useState<KindCode | null>(initialKind);
  const [query, setQuery] = useState(initialQuery);
  const [selected, setSelected] = useState<string | null>(null);
  const needle = query.trim().toLowerCase();
  // the page's own filtering: a search spans every course
  const groups = sortGroups(filterGroups(data, { course: needle ? "all" : course, kind })).filter((g) => !needle || `${g.title} ${g.courseTitle}`.toLowerCase().includes(needle));
  return (
    <div className="h-[560px] w-[380px] max-w-full">
      <InboxQueue
        inbox={data}
        loading={loading}
        error={error}
        onRetry={noop}
        course={course}
        kind={kind}
        query={query}
        groups={groups}
        selectedKey={selected}
        now={NOW}
        hrefFor={(key) => `/instructor/inbox?group=${encodeURIComponent(key)}`}
        onOpen={setSelected}
        onKind={setKind}
        onQuery={setQuery}
        onCourse={setCourse}
        lockedCourse={locked}
      />
    </div>
  );
}

export function TopBarInboxDemo({ current = "queue", hideCounts = false, drawer = false }: { current?: "queue" | "done"; hideCounts?: boolean; drawer?: boolean }) {
  const [course, setCourse] = useState("all");
  return <InboxTopBar courses={m.inboxCourses} course={course} onCourse={setCourse} hideCounts={hideCounts} current={current} onOpenQueue={drawer ? noop : undefined} queueCount={6} />;
}

export function DoneLogDemo({ rows, loading = false, error = false }: { rows: typeof m.activity | undefined; loading?: boolean; error?: boolean }) {
  const [kind, setKind] = useState<KindCode | null>(null);
  const [days, setDays] = useState(7);
  return <DoneLog rows={rows} loading={loading} error={error} onRetry={noop} kind={kind} days={days} onKind={setKind} onDays={setDays} now={NOW} />;
}

// ── course list ──────────────────────────────────────────────────

const toggleIn = (set: Set<string>, id: string, on: boolean) => {
  const next = new Set(set);
  if (on) next.add(id);
  else next.delete(id);
  return next;
};

export function RowDemo({ course, revenue = rowRevenue(course), selected: initial = false }: { course: InstructorCourseRow; revenue?: { gross: number } | null; selected?: boolean }) {
  const [selected, setSelected] = useState(initial);
  return (
    <Seeded seeds={[{ key: studioKeys.reviewNotes(course.id), data: m.reviewNotes }]}>
      <div className={tableFrame}>
        <div role="table" aria-label="Khoá học" className="min-w-[1180px]">
          <CourseRow course={course} revenue={revenue} selected={selected} onSelect={(_, on) => setSelected(on)} onAction={noop} now={NOW} />
        </div>
      </div>
    </Seeded>
  );
}

export function CourseTableDemo({ rows, loading = false, children }: { rows: InstructorCourseRow[]; loading?: boolean; children?: ReactNode }) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [dir, setDir] = useState<SortDir>("desc");
  return (
    <Seeded seeds={[{ key: studioKeys.reviewNotes("c-js"), data: m.reviewNotes }]}>
      <div className={tableFrame}>
        <CourseTable
          rows={rows}
          loading={loading}
          revenueFor={rowRevenue}
          selected={selected}
          onSelect={(id, on) => setSelected((s) => toggleIn(s, id, on))}
          onSelectAll={(on) => setSelected(on ? new Set(rows.map((r) => r.id)) : new Set())}
          sort="date"
          dir={dir}
          onSort={() => setDir((d) => (d === "asc" ? "desc" : "asc"))}
          onAction={noop}
          now={NOW}
        >
          {children}
        </CourseTable>
      </div>
    </Seeded>
  );
}

export function FilterBarDemo({ initial }: { initial: CourseFilters }) {
  const [value, setValue] = useState(initial);
  return (
    <CourseFilterBar
      value={value}
      categories={m.categories}
      onChange={(patch) => setValue((v) => ({ ...v, ...patch }))}
      onClear={() => setValue({ q: "", lifecycle: [], role: [], categoryId: "" })}
    />
  );
}

// ── course workspace ─────────────────────────────────────────────

export function LearnerTableDemo({ loading = false, children }: { loading?: boolean; children?: ReactNode }) {
  const [current, setCurrent] = useState<string | null>("u2");
  const [dir, setDir] = useState<SortDir>("desc");
  return (
    <div className={tableFrame}>
      <LearnerTable rows={loading || children ? [] : m.learners} loading={loading} current={current} dir={dir} sorted onSortJoined={() => setDir((d) => (d === "asc" ? "desc" : "asc"))} onOpen={setCurrent} now={NOW}>
        {children}
      </LearnerTable>
    </div>
  );
}

export function DrawerDemo({ row = m.learners[1], state = "ok" }: { row?: (typeof m.learners)[number]; state?: "ok" | "loading" | "error" }) {
  const key = [...studioKeys.course("c-db"), "learner", row.userId];
  const progress: Seed = state === "ok" ? { key, data: m.learnerProgress } : { key, state };
  return (
    <Seeded seeds={[progress, { key: studioKeys.certRequests("c-db"), data: m.certRequests }]}>
      <Contained height={720}>
        <LearnerDrawer courseId="c-db" userId={row.userId} row={row} onClose={noop} />
      </Contained>
    </Seeded>
  );
}

export function QuizTableDemo({ initialOpen = null }: { initialOpen?: string | null }) {
  const [open, setOpen] = useState<string | null>(initialOpen);
  return (
    <Seeded seeds={[{ key: studioKeys.quizEssays("qz1"), data: [] }, { key: studioKeys.quizQuestions("c-db", "qz1"), data: m.quizAccuracy }]}>
      <div className={tableFrame}>
        {/* only the first quiz is seeded: the others keep their row closed rather than fetch */}
        <QuizTable courseId="c-db" quizzes={m.quizzes} open={open} onToggle={(id) => setOpen((o) => (o === id || id !== "qz1" ? null : id))} grading={null} onGrade={noop} now={NOW} />
      </div>
    </Seeded>
  );
}

// ── certificates & notifications ─────────────────────────────────

export function CertTableDemo({ status, rows, busy = [], errors = {}, rejecting: initialRejecting = null }: { status: CertStatus; rows: CertRowView[]; busy?: string[]; errors?: Record<string, string>; rejecting?: string | null }) {
  const [selected, setSelected] = useState<Set<string>>(() => new Set(rows.filter((r) => r.eligible).map((r) => r.id)));
  const [rejecting, setRejecting] = useState<string | null>(initialRejecting);
  return (
    <div className={tableFrame}>
      <CertificateTable
        status={status}
        rows={rows}
        selected={selected}
        onSelect={(id, on) => setSelected((s) => toggleIn(s, id, on))}
        onSelectAll={(on) => setSelected(on ? new Set(rows.map((r) => r.id)) : new Set())}
        rejecting={rejecting}
        onOpenReject={setRejecting}
        busy={new Set(busy)}
        rowErrors={errors}
        onApprove={noop}
        onReject={async () => setRejecting(null)}
        now={NOW}
      />
    </div>
  );
}

export function CourseFilterMenuDemo() {
  const [value, setValue] = useState<string | undefined>();
  return (
    <CourseFilterMenu
      courses={m.inboxCourses.map((c) => ({ courseId: c.courseId, title: c.title, thumbnailUrl: c.thumbnailUrl, pending: c.courseId === "c-db" ? 4 : 0 }))}
      value={value}
      onChange={setValue}
    />
  );
}

export function NotifRowDemo({ n, selected: initial = false, busy = false, highlight = "" }: { n: (typeof m.notifications)[number]; selected?: boolean; busy?: boolean; highlight?: string }) {
  const [selected, setSelected] = useState(initial);
  return (
    <ul className="m-0 list-none rounded-xl bg-surface p-0 shadow-[0_0_0_1px_var(--color-line)]">
      <NotificationRow notification={n} selected={selected} busy={busy} highlight={highlight} now={NOW} onSelect={setSelected} onOpen={noop} onToggleRead={noop} onDelete={noop} />
    </ul>
  );
}

export function RailDemo({ counts = m.notificationCounts, initial = { filter: "all" } }: { counts?: typeof m.notificationCounts | null; initial?: { filter: NotifFilter; type?: string } }) {
  const [state, setState] = useState(initial);
  return <div className="w-[260px]"><NotificationFilterRail filter={state.filter} type={state.type} counts={counts} onChange={setState} /></div>;
}

export function ToolbarDemo({ selectedCount = 0 }: { selectedCount?: number }) {
  const [query, setQuery] = useState("");
  return (
    <NotificationToolbar
      selectedCount={selectedCount}
      unreadSelected={Math.min(selectedCount, 2)}
      rowCount={8}
      onToggleAll={noop}
      onMarkSelectedRead={noop}
      onDeleteSelected={noop}
      query={query}
      onSearch={setQuery}
      unreadTotal={9}
      onReadAll={noop}
      onMarkAllUnread={noop}
    />
  );
}

// ── editor ───────────────────────────────────────────────────────

const dragProps = { draggable: true, onDragStart: noop, onDragEnd: noop };

export function TreeRowDemo(props: { lesson: FlatLesson; dot: DotState; percent?: number; current?: boolean; flagged?: boolean; renaming?: boolean; locked?: boolean; pending?: boolean }) {
  return (
    <div role="tree" aria-label="Chương trình học" className="w-[300px] rounded-xl bg-surface p-2 shadow-[0_0_0_1px_var(--color-line)]">
      <TreeRow
        lesson={props.lesson}
        current={props.current ?? false}
        dot={props.dot}
        percent={props.percent ?? 0}
        flagged={props.flagged ?? false}
        renaming={props.renaming ?? false}
        tabbable
        locked={props.locked ?? false}
        pending={props.pending}
        dragProps={dragProps}
        rowRef={null}
        onOpen={noop}
        onRenameStart={noop}
        onRenameEnd={noop}
        onKeyDown={noop}
      />
    </div>
  );
}

export function TreeFilterDemo({ initialKind = "all", initialQuery = "" }: { initialKind?: TreeFilterKind; initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery);
  const [kind, setKind] = useState<TreeFilterKind>(initialKind);
  return <div className="w-[300px]"><TreeFilter query={query} onQuery={setQuery} kind={kind} onKind={setKind} counts={{ all: 42, missing: 3, flagged: 0 }} searchRef={null} onEnter={noop} /></div>;
}

export function SwitchDemo({ initial, disabled = false, id, text }: { initial: boolean; disabled?: boolean; id?: string; text: string }) {
  const [on, setOn] = useState(initial);
  return <Switch id={id} checked={on} onChange={setOn} disabled={disabled} label={text} />;
}

export function PreviewSwitchDemo() {
  const [on, setOn] = useState(false);
  return <PreviewSwitch checked={on} onChange={setOn} />;
}

export function TitleFieldDemo({ initial }: { initial: string }) {
  const [value, setValue] = useState(initial);
  return <TitleField value={value} onChange={setValue} invalid={!value.trim()} />;
}

export function UploadCardDemo({ job }: { job: UploadJob }) {
  const [store] = useState(() => new UploadStore());
  return <UploadCard job={job} store={store} />;
}

export function TrayDemo({ jobs }: { jobs: UploadJob[] }) {
  const [list, setList] = useState(jobs);
  return (
    <Contained height={360}>
      <UploadTray uploads={list} onCancel={(id) => setList((l) => l.filter((j) => j.id !== id))} onRetry={noop} onClear={() => setList((l) => l.filter((j) => j.status !== "done"))} />
    </Contained>
  );
}

export function RailDemoEditor(props: { readiness?: typeof m.readinessAlmost | null; loading?: boolean; failed?: boolean; role?: CourseRole; lifecycle?: InstructorCourseRow["lifecycle"]; withNotes?: boolean; errors?: typeof noErrors }) {
  return (
    <div className="w-[320px]">
      <ReadinessRail
        readiness={props.readiness}
        loading={props.loading ?? false}
        failed={props.failed ?? false}
        onRetry={noop}
        errors={props.errors ?? noErrors}
        nice={{ goals: 3, hasIntroVideo: false }}
        role={props.role ?? "OWNER"}
        lifecycle={props.lifecycle ?? "DRAFT"}
        notes={props.withNotes ? m.reviewNotes.notes : []}
        reason={props.withNotes ? m.reviewNotes.reason : null}
        onJump={noop}
        onSubmit={noop}
        onQueue={noop}
      />
    </div>
  );
}

// ── profile ──────────────────────────────────────────────────────

/** SaveBar is sticky at the bottom: a scroll box of its own keeps it on the stage instead of the page. */
export function SaveBarDemo({ state, errorCount = 0 }: { state: SaveBarState; errorCount?: number }) {
  return (
    <div className="h-[220px] overflow-y-auto rounded-xl bg-canvas p-4 shadow-[inset_0_0_0_1px_var(--color-line)]">
      <div className={`${panel} grid gap-2 p-5 text-[13.5px] text-fg-muted`}>
        <b className="text-fg">Hồ sơ công khai</b>
        <p className="m-0">Nội dung giả để thanh lưu dính ở đáy khung cuộn này, như ở cuối biểu mẫu thật.</p>
        <p className="m-0">Cuộn xuống để thấy thanh lưu bám theo.</p>
        <div className="h-40" />
      </div>
      <SaveBar state={state} errorCount={errorCount} onSave={noop} onDiscard={noop} />
    </div>
  );
}

const draft: ProfileDraft = { name: "Nguyễn Minh Anh", bio: "Kỹ sư dữ liệu 10 năm, từng dẫn dắt đội nền tảng dữ liệu tại hai công ty thương mại điện tử.", phone: "0912 345 678", gender: "FEMALE" };

export function ProfileDemo({ which, errors = {}, disabled = false }: { which: "public" | "private"; errors?: ProfileErrors; disabled?: boolean }) {
  const [value, setValue] = useState<ProfileDraft>(errors.name ? { ...draft, name: "" } : errors.phone ? { ...draft, phone: "12ab" } : draft);
  const onChange = (patch: Partial<ProfileDraft>) => setValue((v) => ({ ...v, ...patch }));
  return which === "public" ? (
    <PublicSection draft={value} saved={draft} errors={errors} disabled={disabled} onChange={onChange} onPickPhoto={noop} />
  ) : (
    <PrivateSection draft={value} saved={draft} errors={errors} disabled={disabled} email="minhanh@cinx.vn" onChange={onChange} />
  );
}
