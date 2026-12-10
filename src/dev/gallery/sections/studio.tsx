import { useState, type ReactNode } from "react";
import { BookOpen, FileText, Layers, ListChecks, Plus, Send, Settings, Video } from "lucide-react";
import type { CertificateConditionsRequest, InboxKind } from "@/shared/types";
import { studioKeys } from "@/features/instructor/lib/studio-keys";
import { CHIP_CODES } from "@/features/instructor/lib/kinds";
import { Avatar, KindTile, Kbd, ProgressBar } from "@/features/instructor/ui/StudioBits";
import { btn, checkHit, chip, ctl, field, label as labelCls, type ButtonVariant } from "@/features/instructor/ui/classes";
import { StudioDialog } from "@/features/instructor/ui/StudioDialog";
import { ConfirmDialog } from "@/features/instructor/ui/ConfirmDialog";
import { ListFooter } from "@/features/instructor/ui/ListFooter";
import { StudioUserMenu } from "@/features/instructor/shell/StudioUserMenu";
import { KpiStrip, type RevenuePart } from "@/features/instructor/overview/KpiStrip";
import { CourseTable as OverviewCourseTable } from "@/features/instructor/overview/CourseTable";
import { QueueSummary } from "@/features/instructor/overview/QueueSummary";
import { Sparkline } from "@/features/instructor/overview/Sparkline";
import { OverviewError, OverviewOnboarding, OverviewSkeleton } from "@/features/instructor/overview/OverviewStates";
import { chartPoints, periodRange } from "@/features/instructor/overview/overview-data";
import { LessonReach } from "@/features/instructor/course/overview/LessonReach";
import { StatusCard } from "@/features/instructor/course/overview/StatusCard";
import { WorkCard } from "@/features/instructor/course/overview/WorkCard";
import { EditorOverview } from "@/features/instructor/course/overview/EditorOverview";
import { CourseMenu } from "@/features/instructor/course/CourseMenu";
import { TeamTable } from "@/features/instructor/course/team/TeamTable";
import { QueueCard } from "@/features/instructor/inbox/QueueCard";
import { QuestionTool } from "@/features/instructor/inbox/tools/QuestionTool";
import { GradeTool } from "@/features/instructor/inbox/tools/GradeTool";
import { CertificateTool } from "@/features/instructor/inbox/tools/CertificateTool";
import { LinkOutTool } from "@/features/instructor/inbox/tools/LinkOutTool";
import { AnswerComposer } from "@/features/instructor/inbox/tools/AnswerComposer";
import { ToolHeader } from "@/features/instructor/inbox/tools/ToolHeader";
import { CertificateConditionsDialog } from "@/features/instructor/inbox/tools/CertificateConditionsDialog";
import { InvitationList } from "@/features/instructor/courses/InvitationList";
import { BulkBar } from "@/features/instructor/courses/BulkBar";
import { CourseStatusGlyph } from "@/features/instructor/courses/CourseStatusGlyph";
import type { CourseFilters } from "@/features/instructor/courses/CourseFilterBar";
import type { CertRowView } from "@/features/instructor/certificates/CertificateTable";
import { StatusTabs } from "@/features/instructor/certificates/StatusTabs";
import { CertificateBulkBar } from "@/features/instructor/certificates/CertificateBulkBar";
import type { FlatLesson } from "@/features/instructor/editor/editor-model";
import type { UploadJob } from "@/features/instructor/editor/lib/upload-store";
import { validateForm } from "@/features/instructor/editor/lib/course-form";
import { CommandPalette, type PaletteItem } from "@/features/instructor/editor/tree/CommandPalette";
import { Card, Field, UnitInput } from "@/features/instructor/editor/ui/fields";
import { inputClass } from "@/features/instructor/editor/ui/field-classes";
import { LessonDot, StatusCircle } from "@/features/instructor/editor/ui/StatusGlyphs";
import { DropZone, FileCard, Section } from "@/features/instructor/editor/lessons/LessonBits";
import { QuizSettings } from "@/features/instructor/editor/lessons/QuizSettings";
import { PanelPrice } from "@/features/instructor/editor/panels/PanelPrice";
import { PanelInfo } from "@/features/instructor/editor/panels/PanelInfo";
import { GoalsCard } from "@/features/instructor/editor/panels/GoalsCard";
import { CreateCourseDialog } from "@/features/instructor/editor/panels/CreateCourseDialog";
import { ProfileRail } from "@/features/instructor/profile/ProfileRail";
import {
  CertTableDemo,
  ChartDemo,
  Contained,
  CourseFilterMenuDemo,
  CourseTableDemo,
  DoneLogDemo,
  DrawerDemo,
  EditorMock,
  FilterBarDemo,
  FocusBarDemo,
  FormDemo,
  IndicatorDemo,
  LearnerTableDemo,
  MetricDemo,
  NotifRowDemo,
  Opener,
  PreviewSwitchDemo,
  ProfileDemo,
  QueueDemo,
  QuizTableDemo,
  RailDemo,
  RailDemoEditor,
  RowDemo,
  SaveBarDemo,
  Seeded,
  SwitchDemo,
  TitleFieldDemo,
  ToolbarDemo,
  TopBarDemo,
  TopBarInboxDemo,
  TrayDemo,
  TreeFilterDemo,
  TreeRowDemo,
  UploadCardDemo,
} from "../mocks/studio-demos";
import { certNameKey, metricsZero, noAssistant, noErrors, noop, resolved, tableFrame, templates } from "../mocks/studio-fixtures";
import * as m from "../mocks/studio-data";
import type { GallerySection, Specimen } from "../types";

const now = m.GALLERY_NOW;
const src = (path: string) => `src/features/instructor/${path}`;

// ── fixtures used by the specimens ───────────────────────────────

const range30 = periodRange("30d");
const points = chartPoints(range30, m.overview, m.revenue);
const pointsZero = chartPoints(range30, m.overviewZero, m.revenueZero);
const pointsSpike = chartPoints(range30, m.overviewZero, m.revenueSpike);
const points12 = chartPoints(periodRange("12m"), m.overview, m.revenue);

const revenuePart = (data: RevenuePart["data"], state: "ok" | "loading" | "error" = "ok"): RevenuePart => ({ data: state === "ok" ? data : undefined, isPending: state === "loading", isError: state === "error", retry: noop });

/** Inbox tools fill the right zone of Hộp việc: a fixed-height column like the page gives them. */
const toolFrame = (children: ReactNode) => <div className="flex h-[620px] flex-col overflow-hidden rounded-xl bg-canvas shadow-[0_0_0_1px_var(--color-line)]">{children}</div>;

const noFilters: CourseFilters = { q: "", lifecycle: [], role: [], categoryId: "" };
const menuCounts = { waiting: 7, overdue: 2, learners: 1284, team: 4 };

const certRow = (i: number, extra: Partial<CertRowView> = {}): CertRowView => {
  const request = m.certRequests[i];
  const name = m.certNames.get(request.userId ?? "")?.name ?? "Học viên";
  return { id: request.id ?? String(i), request, name, courseTitle: i === 3 ? m.LONG_TITLE : m.courseLive.title, courseImage: i === 3 ? null : m.courseLive.thumbnailUrl, checks: request.checks, cond: m.certConditions, eligible: Boolean(request.checks?.eligible), lowercase: name === name.toLocaleLowerCase("vi"), ...extra };
};

const lesson = (id: string, title: string, type: FlatLesson["type"], isPreview = false): FlatLesson => ({ id, title, type, sectionId: "s1", sectionTitle: "Chương 1 · Nền tảng", isPreview, prerequisiteIds: [], duration: 12 });

const job = (id: string, extra: Partial<UploadJob>): UploadJob => ({ id, name: "bai-03-chuan-hoa.mp4", kind: "video", lessonTitle: "Chuẩn hoá 1NF, 2NF, 3NF", loaded: 0, total: 412_000_000, status: "queued", ...extra });
const uploadJobs: UploadJob[] = [
  job("u1", { status: "uploading", loaded: 173_000_000, startedAt: now - 40_000 }),
  job("u2", { name: "anh-bia-khoa-hoc-co-so-du-lieu-quan-he-ban-cuoi-cung-final-v3.png", kind: "image", lessonTitle: undefined, total: 2_400_000 }),
  job("u3", { name: "bai-tap-thu-vien.pdf", kind: "attachment", lessonTitle: "Bài tập: thiết kế lược đồ", status: "error", failedAt: "upload", loaded: 1_200_000, total: 2_900_000 }),
  job("u4", { name: "gioi-thieu.mp4", kind: "promo", lessonTitle: undefined, status: "done", loaded: 88_000_000, total: 88_000_000 }),
];

const paletteItems: PaletteItem[] = [
  { id: "l1", group: "lesson", label: "Giới thiệu khoá học", hint: "Chương 1 · Nền tảng", icon: Video, run: noop },
  { id: "l2", group: "lesson", label: "Thực thể, thuộc tính và khoá chính", hint: "Chương 1 · Nền tảng", icon: FileText, run: noop },
  { id: "l3", group: "lesson", label: "Bài kiểm tra chương 2", hint: "Chương 2 · Quan hệ", icon: ListChecks, run: noop },
  { id: "a1", group: "action", label: "Thêm bài video vào Chương 2", hint: "N", icon: Plus, run: noop },
  { id: "a2", group: "action", label: "Thêm chương", icon: Layers, run: noop },
  { id: "a3", group: "action", label: "Thông tin cơ bản", icon: Settings, run: noop },
  { id: "a4", group: "action", label: "Gửi duyệt", hint: "Còn 1 việc", icon: Send, run: noop },
];

const KINDS: InboxKind[] = ["GRADING", "QUIZ_ESSAYS", "QUESTIONS", "REVIEWS", "CERTIFICATES", "COURSE_REJECTED"];
const VARIANTS: ButtonVariant[] = ["primary", "ok", "ghost", "soft", "bad", "badSolid", "plain"];
const LIFECYCLES = ["LIVE", "NEEDS_FIX", "IN_REVIEW", "DRAFT", "ARCHIVED"] as const;

// ── sections ─────────────────────────────────────────────────────

const shell: Specimen[] = [
  {
    name: "StudioShell (không render trọn)",
    source: src("shell/StudioShell.tsx"),
    note: "Shell đầy đủ không render được ở đây: NotificationBell mở WebSocket STOMP và gọi NotificationApi trực tiếp, trợ lý là cột của AgentDock trong RootLayout. Các mảnh của nó (menu tài khoản, Avatar, Kbd) nằm ở các mẫu dưới.",
    render: () => <p className="m-0 text-[13px] text-fg-muted">Xem StudioUserMenu, Avatar, Kbd bên dưới.</p>,
  },
  { name: "StudioUserMenu", source: src("shell/StudioUserMenu.tsx"), note: "Mục Đăng xuất gọi logout() thật và xoá queryClient toàn cục.", render: () => <StudioUserMenu name="Nguyễn Minh Anh" /> },
  {
    name: "Avatar · ảnh, chữ tắt, không tên",
    source: src("ui/StudioBits.tsx"),
    render: () => (
      <div className="flex items-center gap-3">
        <Avatar src={m.thumb(280)} name="Lê Thu Hà" size={44} />
        <Avatar name="Nguyễn Minh Anh" size={44} />
        <Avatar name="Đỗ Hoàng Long" />
        <Avatar name="" size={32} />
        <Avatar name="Á" size={22} />
      </div>
    ),
  },
  {
    name: "KindTile · mọi loại việc, ba cỡ",
    source: src("ui/StudioBits.tsx"),
    render: () => (
      <div className="grid gap-2">
        {([30, 36, 38] as const).map((size) => (
          <div key={size} className="flex gap-2">{KINDS.map((k) => <KindTile key={k} kind={k} size={size} />)}</div>
        ))}
      </div>
    ),
  },
  {
    name: "ProgressBar · 0, 40%, 100%, vượt 100%",
    source: src("ui/StudioBits.tsx"),
    render: () => (
      <div className="grid w-[260px] gap-3">
        <ProgressBar value={0} />
        <ProgressBar value={0.4} />
        <ProgressBar value={1} />
        <ProgressBar value={1.6} />
      </div>
    ),
  },
  { name: "Kbd", source: src("ui/StudioBits.tsx"), render: () => <span className="flex gap-1.5"><Kbd>⌘K</Kbd><Kbd>/</Kbd><Kbd>↵</Kbd><Kbd>Esc</Kbd></span> },
  {
    name: "btn() · mọi biến thể, md",
    source: src("ui/classes.ts"),
    render: () => <div className="flex flex-wrap gap-2">{VARIANTS.map((v) => <button key={v} type="button" className={btn(v)}><Plus aria-hidden />{v}</button>)}</div>,
  },
  {
    name: "btn() · sm và disabled",
    source: src("ui/classes.ts"),
    render: () => (
      <div className="grid gap-2">
        <div className="flex flex-wrap gap-2">{VARIANTS.map((v) => <button key={v} type="button" className={btn(v, "sm")}>{v}</button>)}</div>
        <div className="flex flex-wrap gap-2">{VARIANTS.map((v) => <button key={v} type="button" disabled className={btn(v, "sm")}>{v}</button>)}</div>
      </div>
    ),
  },
  {
    name: "ctl · chip() · field · label · checkHit",
    source: src("ui/classes.ts"),
    render: () => (
      <div className="grid max-w-[520px] gap-3">
        <div className="flex flex-wrap gap-2">
          <button type="button" className={ctl}><BookOpen aria-hidden />30 ngày qua</button>
          <label className="relative inline-flex">
            <span className="sr-only">Khoá học</span>
            <select className={`${ctl} appearance-none border-0 bg-none pr-8 focus:ring-0`} defaultValue="all">
              <option value="all">Tất cả khoá học</option>
              <option value="c-db">{m.courseLive.title}</option>
            </select>
          </label>
        </div>
        <div className="flex flex-wrap gap-1.5">{CHIP_CODES.map((c, i) => <button key={c} type="button" aria-pressed={i === 1} className={chip(i === 1)}>{["Chấm bài", "Câu hỏi", "Đánh giá", "Chứng chỉ"][i]}</button>)}</div>
        <span className={labelCls}>Nhãn mục viết hoa</span>
        <textarea aria-label="Nhận xét" rows={3} className={field} placeholder="Viết nhận xét cho học viên…" />
        <input aria-label="Nhận xét ngắn" className={field} defaultValue="Bài làm rất tốt, nhưng cần thêm chỉ mục cho cột ngày hẹn trả." />
        <label className="flex items-center gap-2 text-[13px] font-semibold">
          <span className={checkHit}><input type="checkbox" defaultChecked className="size-4 rounded border-line-strong text-brand focus:ring-brand/30" /></span>
          Chọn tất cả
        </label>
      </div>
    ),
  },
  { name: "ListFooter · trang giữa", source: src("ui/ListFooter.tsx"), render: () => <ListFooter sizes={[10, 30, 50, 100]} size={30} page={2} pages={5} from={31} to={60} total={128} onSize={noop} onPage={noop} /> },
  { name: "ListFooter · một trang (hai mũi tên tắt)", source: src("ui/ListFooter.tsx"), render: () => <ListFooter sizes={[10, 30, 50, 100]} size={30} page={1} pages={1} from={1} to={3} total={3} onSize={noop} onPage={noop} /> },
  {
    name: "StudioDialog · mở bằng nút",
    source: src("ui/StudioDialog.tsx"),
    note: "Portal vào body, phủ cả trang: không thể giữ trong khung.",
    render: () => (
      <Opener
        label="Mở hộp thoại"
        render={(close) => (
          <StudioDialog
            title="Mời người cùng soạn"
            subtitle={m.LONG_TITLE}
            closeLabel="Đóng"
            onClose={close}
            footer={<><button type="button" className={btn("ghost")} onClick={close}>Huỷ</button><button type="button" className={btn("primary")} onClick={close}>Gửi lời mời</button></>}
          >
            <div className="grid gap-3 px-5 py-4">
              <Field id="g-invite" label="Email giảng viên" hint="Người này cần có tài khoản giảng viên.">
                <input id="g-invite" className={inputClass(false)} placeholder="ten@vidu.vn" aria-describedby="g-invite-d" />
              </Field>
            </div>
          </StudioDialog>
        )}
      />
    ),
  },
  {
    name: "ConfirmDialog · primary, badSolid, lỗi",
    source: src("ui/ConfirmDialog.tsx"),
    note: "Nút thứ ba trả về lỗi: hộp giữ mở và nút xác nhận bật lại.",
    render: () => (
      <div className="flex flex-wrap gap-2">
        <Opener label="Gửi duyệt" render={(close) => <ConfirmDialog title="Gửi khoá học đi duyệt?" confirmLabel="Gửi duyệt" onConfirm={() => new Promise((r) => setTimeout(r, 900))} onClose={close}><p className="m-0">Trong lúc chờ duyệt bạn không sửa được nội dung.</p></ConfirmDialog>} />
        <Opener label="Xoá vĩnh viễn" variant="bad" render={(close) => <ConfirmDialog title={`Xoá “${m.LONG_TITLE}”?`} tone="badSolid" confirmLabel="Xoá vĩnh viễn" onConfirm={() => new Promise((r) => setTimeout(r, 900))} onClose={close}><p className="m-0">Không thể hoàn tác.</p></ConfirmDialog>} />
        <Opener label="Xác nhận thất bại" render={(close) => <ConfirmDialog title="Lưu trữ khoá học?" confirmLabel="Lưu trữ" onConfirm={() => new Promise((_, reject) => setTimeout(() => reject(new Error("x")), 700))} onClose={close} />} />
      </div>
    ),
  },
  {
    name: "CourseStatusGlyph · mọi vòng đời",
    source: src("courses/CourseStatusGlyph.tsx"),
    render: () => (
      <div className="grid gap-2">
        {LIFECYCLES.map((l) => <CourseStatusGlyph key={l} lifecycle={l} withLabel />)}
        <span className="flex gap-2">{LIFECYCLES.map((l) => <CourseStatusGlyph key={l} lifecycle={l} />)}</span>
      </div>
    ),
  },
  ...(["wide", "folded", "loading", "editor"] as const).map(
    (kind): Specimen => ({
      name: `CourseMenu · ${{ wide: "mở rộng", folded: "thu gọn 72px", loading: "đang tải", editor: "vai trò Biên tập" }[kind]}`,
      source: src("course/CourseMenu.tsx"),
      note: kind === "wide" ? "Dưới 900px menu luôn thu gọn (media query), kể cả trong khung này. Khi mount, menu scrollIntoView mục hiện tại: trang gallery có thể tự cuộn." : undefined,
      render: () => (
        <div className="h-[560px] overflow-hidden rounded-xl bg-surface shadow-[0_0_0_1px_var(--color-line)]" style={{ width: kind === "folded" ? 96 : 300 }}>
          <CourseMenu
            course={kind === "loading" ? undefined : kind === "editor" ? m.courseEditorRole : m.courseLong}
            courseId="c-long"
            active={kind === "folded" ? "work" : "overview"}
            folded={kind === "folded"}
            counts={menuCounts}
          />
        </div>
      ),
    }),
  ),
];

const overviewSpecimens: Specimen[] = [
  { name: "KpiStrip · bình thường", source: src("overview/KpiStrip.tsx"), render: () => <KpiStrip overview={m.overview} revenue={revenuePart(m.revenue)} days={30} points={points} /> },
  { name: "KpiStrip · kỳ trước bằng 0", source: src("overview/KpiStrip.tsx"), render: () => <KpiStrip overview={{ ...m.overview, newLearnersPrevious: 0 }} revenue={revenuePart(m.revenuePreviousZero)} days={30} points={points} /> },
  { name: "KpiStrip · không có đơn, chưa có đánh giá", source: src("overview/KpiStrip.tsx"), render: () => <KpiStrip overview={m.overviewZero} revenue={revenuePart(m.revenueZero)} days={30} points={pointsZero} /> },
  { name: "KpiStrip · doanh thu đang tải", source: src("overview/KpiStrip.tsx"), render: () => <KpiStrip overview={m.overview} revenue={revenuePart(null, "loading")} days={30} points={points} /> },
  { name: "KpiStrip · doanh thu lỗi", source: src("overview/KpiStrip.tsx"), render: () => <KpiStrip overview={m.overview} revenue={revenuePart(null, "error")} days={30} points={points} /> },
  { name: "RevenueChart · 30 ngày", source: src("overview/RevenueChart.tsx"), note: "Di chuột lên cột để thấy bảng số.", render: () => <ChartDemo pts={points} /> },
  { name: "RevenueChart · chế độ thực nhận", source: src("overview/RevenueChart.tsx"), render: () => <ChartDemo pts={points} initialMode="net" /> },
  { name: "RevenueChart · 12 tháng", source: src("overview/RevenueChart.tsx"), render: () => <ChartDemo pts={points12} byMonth /> },
  { name: "RevenueChart · mọi ngày bằng 0 (không empty)", source: src("overview/RevenueChart.tsx"), note: "empty=false với chuỗi toàn 0: trục vẫn vẽ các bậc mặc định 0–3.", render: () => <ChartDemo pts={pointsZero} /> },
  { name: "RevenueChart · trạng thái trống", source: src("overview/RevenueChart.tsx"), render: () => <ChartDemo pts={pointsZero} empty /> },
  { name: "RevenueChart · một ngày tăng vọt", source: src("overview/RevenueChart.tsx"), render: () => <ChartDemo pts={pointsSpike} /> },
  { name: "RevenueChart · doanh thu đang tải", source: src("overview/RevenueChart.tsx"), render: () => <ChartDemo pts={points} revenue="loading" /> },
  { name: "RevenueChart · doanh thu lỗi", source: src("overview/RevenueChart.tsx"), render: () => <ChartDemo pts={points} revenue="error" /> },
  { name: "QueueSummary · có việc", source: src("overview/QueueSummary.tsx"), render: () => <QueueSummary inbox={m.inbox} loading={false} error={false} courseId="" now={now} /> },
  { name: "QueueSummary · đang tải", source: src("overview/QueueSummary.tsx"), render: () => <QueueSummary inbox={undefined} loading error={false} courseId="" now={now} /> },
  { name: "QueueSummary · hết việc", source: src("overview/QueueSummary.tsx"), render: () => <QueueSummary inbox={m.inboxEmpty} loading={false} error={false} courseId="" now={now} /> },
  { name: "QueueSummary · lỗi", source: src("overview/QueueSummary.tsx"), render: () => <QueueSummary inbox={null} loading={false} error courseId="" now={now} /> },
  { name: "CourseTable (Tổng quan) · mọi trạng thái khoá", source: src("overview/CourseTable.tsx"), render: () => <OverviewCourseTable courses={m.overview.courses} revenue={m.revenue} /> },
  { name: "CourseTable (Tổng quan) · doanh thu chưa có", source: src("overview/CourseTable.tsx"), render: () => <OverviewCourseTable courses={m.overview.courses.slice(0, 2)} revenue={null} /> },
  { name: "CourseTable (Tổng quan) · không có khoá", source: src("overview/CourseTable.tsx"), note: "Không có dòng trống: chỉ còn đầu bảng.", render: () => <OverviewCourseTable courses={[]} revenue={null} /> },
  { name: "Sparkline · tăng, phẳng, một điểm", source: src("overview/Sparkline.tsx"), note: "Một điểm: không vẽ gì.", render: () => <span className="flex items-end gap-4"><Sparkline values={m.seriesNormal.map((p) => p.value)} color="var(--color-brand)" /><Sparkline values={m.seriesZero.map((p) => p.value)} color="var(--color-ok)" /><Sparkline values={[3]} color="var(--color-bad)" /></span> },
  { name: "OverviewSkeleton", source: src("overview/OverviewStates.tsx"), render: () => <OverviewSkeleton /> },
  { name: "OverviewError", source: src("overview/OverviewStates.tsx"), render: () => <OverviewError code="HTTP_503" at="09:41" onRetry={noop} /> },
  { name: "OverviewOnboarding · chưa có khoá", source: src("overview/OverviewStates.tsx"), render: () => <OverviewOnboarding /> },
  { name: "MetricTabs · bình thường", source: src("course/overview/MetricTabs.tsx"), render: () => <MetricDemo series={m.seriesNormal} /> },
  { name: "MetricTabs · toàn 0", source: src("course/overview/MetricTabs.tsx"), render: () => <MetricDemo series={m.seriesZero} list={metricsZero} /> },
  { name: "MetricTabs · một ngày tăng vọt", source: src("course/overview/MetricTabs.tsx"), render: () => <MetricDemo series={m.seriesSpike} /> },
  { name: "MetricTabs · đang tải", source: src("course/overview/MetricTabs.tsx"), render: () => <MetricDemo series={null} /> },
  { name: "MetricTabs · chuỗi rỗng", source: src("course/overview/MetricTabs.tsx"), render: () => <MetricDemo series={[]} /> },
  {
    name: "MetricTabs · chưa bán (empty) và dải lỗi",
    source: src("course/overview/MetricTabs.tsx"),
    render: () => (
      <MetricDemo
        series={m.seriesNormal}
        notice={<p className="m-0 bg-warn-subtle px-[18px] py-2 text-xs font-bold text-warn-strong">Không tải được doanh thu · Thử lại</p>}
        empty={<p className="m-0 px-[18px] py-16 text-center text-[13px] text-fg-subtle">Khoá chưa mở bán: chưa có số liệu để vẽ.</p>}
      />
    ),
  },
  { name: "LessonReach · 9 bài, tên rất dài, nút xem tất cả", source: src("course/overview/LessonReach.tsx"), render: () => <LessonReach data={m.reach} loading={false} error={false} onRetry={noop} questionsHref={(id) => `/instructor/courses/c-db/work?lesson=${id}`} /> },
  { name: "LessonReach · 3 bài, tên ngắn", source: src("course/overview/LessonReach.tsx"), render: () => <LessonReach data={m.reachShort} loading={false} error={false} onRetry={noop} questionsHref={() => "#"} /> },
  { name: "LessonReach · chưa có học viên", source: src("course/overview/LessonReach.tsx"), note: "learners 0, lessons []: chỉ còn tiêu đề, không có dòng nào giải thích.", render: () => <LessonReach data={{ learners: 0, lessons: [] }} loading={false} error={false} onRetry={noop} questionsHref={() => "#"} /> },
  { name: "LessonReach · đang tải", source: src("course/overview/LessonReach.tsx"), render: () => <LessonReach data={undefined} loading error={false} onRetry={noop} questionsHref={() => "#"} /> },
  { name: "LessonReach · lỗi", source: src("course/overview/LessonReach.tsx"), render: () => <LessonReach data={undefined} loading={false} error onRetry={noop} questionsHref={() => "#"} /> },
];

const inboxSpecimens: Specimen[] = [
  { name: "InboxTopBar · Hộp việc", source: src("inbox/InboxTopBar.tsx"), bleed: true, render: () => <TopBarInboxDemo /> },
  { name: "InboxTopBar · Đã xử lý, ẩn số, nút ngăn kéo", source: src("inbox/InboxTopBar.tsx"), bleed: true, render: () => <TopBarInboxDemo current="done" hideCounts drawer /> },
  { name: "InboxQueue · tất cả khoá", source: src("inbox/InboxQueue.tsx"), render: () => <QueueDemo /> },
  { name: "InboxQueue · một khoá, theo mức gấp", source: src("inbox/InboxQueue.tsx"), render: () => <QueueDemo initialCourse="c-db" /> },
  { name: "InboxQueue · tìm kiếm", source: src("inbox/InboxQueue.tsx"), render: () => <QueueDemo initialQuery="lược đồ" /> },
  { name: "InboxQueue · tìm không thấy", source: src("inbox/InboxQueue.tsx"), render: () => <QueueDemo initialQuery="kubernetes" /> },
  { name: "InboxQueue · lọc loại không có việc", source: src("inbox/InboxQueue.tsx"), render: () => <QueueDemo initialCourse="c-ux" initialKind="c" /> },
  { name: "InboxQueue · khoá đã hết việc, còn khoá khác", source: src("inbox/InboxQueue.tsx"), render: () => <QueueDemo initialCourse="c-py" /> },
  { name: "InboxQueue · trống hoàn toàn", source: src("inbox/InboxQueue.tsx"), render: () => <QueueDemo data={m.inboxEmpty} /> },
  { name: "InboxQueue · một nguồn lỗi", source: src("inbox/InboxQueue.tsx"), render: () => <QueueDemo data={m.inboxPartial} /> },
  { name: "InboxQueue · khoá cố định (trang Việc)", source: src("inbox/InboxQueue.tsx"), render: () => <QueueDemo initialCourse="c-db" locked /> },
  { name: "InboxQueue · đang tải", source: src("inbox/InboxQueue.tsx"), render: () => <QueueDemo data={undefined} loading /> },
  { name: "InboxQueue · lỗi", source: src("inbox/InboxQueue.tsx"), render: () => <QueueDemo data={null} error /> },
  {
    name: "QueueCard · mọi loại, chọn, làm trước",
    source: src("inbox/QueueCard.tsx"),
    render: () => (
      <div className="w-[360px] rounded-xl bg-surface p-3 shadow-[0_0_0_1px_var(--color-line)]">
        {m.inboxGroups.map((g, i) => <QueueCard key={g.key} group={g} selected={i === 0} suggested={i === 2} href="#" now={now} showCourse={i === 3} onOpen={noop} />)}
      </div>
    ),
  },
  { name: "ToolHeader · có tiến độ", source: src("inbox/tools/ToolHeader.tsx"), bleed: true, render: () => <ToolHeader kind="GRADING" title={`Bài tập · ${m.LONG_TITLE}`} subtitle={m.courseLive.title} progress={{ label: "2/4 đã chấm · còn ~12 phút", value: 0.5 }} focusKey="g" /> },
  {
    name: "QuestionTool · 3 câu chưa trả lời",
    source: src("inbox/tools/QuestionTool.tsx"),
    note: "Dữ liệu gieo sẵn; bấm Gửi sẽ gọi API thật.",
    render: () => (
      <Seeded seeds={[{ key: studioKeys.questions("l-q"), data: m.questions }, { key: studioKeys.myAnswers("l-q"), data: m.pastAnswers }, templates("QNA", ["Cảm ơn bạn đã hỏi! Mình giải thích thêm ở phút 4:20 của bài.", "Bạn xem lại phần chuẩn hoá ở chương 3 nhé."])]}>
        {toolFrame(<QuestionTool group={m.questionsGroup} now={now} onFinished={noop} />)}
      </Seeded>
    ),
  },
  { name: "QuestionTool · không còn câu", source: src("inbox/tools/QuestionTool.tsx"), render: () => <Seeded seeds={[{ key: studioKeys.questions("l-q"), data: [] }, { key: studioKeys.myAnswers("l-q"), data: [] }, templates("QNA")]}>{toolFrame(<QuestionTool group={m.questionsGroup} now={now} onFinished={noop} />)}</Seeded> },
  { name: "QuestionTool · đang tải", source: src("inbox/tools/QuestionTool.tsx"), render: () => <Seeded seeds={[{ key: studioKeys.questions("l-q"), state: "loading" }, { key: studioKeys.myAnswers("l-q"), state: "loading" }]}>{toolFrame(<QuestionTool group={m.questionsGroup} now={now} onFinished={noop} />)}</Seeded> },
  { name: "QuestionTool · lỗi", source: src("inbox/tools/QuestionTool.tsx"), render: () => <Seeded seeds={[{ key: studioKeys.questions("l-q"), state: "error" }, { key: studioKeys.myAnswers("l-q"), data: [] }]}>{toolFrame(<QuestionTool group={m.questionsGroup} now={now} onFinished={noop} />)}</Seeded> },
  {
    name: "GradeTool · có tiêu chí",
    source: src("inbox/tools/GradeTool.tsx"),
    note: "⌘↵ ở bất kỳ đâu trên trang gallery sẽ lưu điểm (gọi API thật): công cụ nghe phím trên window.",
    render: () => <Seeded seeds={[{ key: studioKeys.grading("l-asg"), data: m.grading }, templates("GRADE", ["Bài làm tốt, rõ ràng.", "Cần bổ sung khoá ngoại cho bảng phiếu mượn."]), noAssistant]}>{toolFrame(<GradeTool group={m.gradingGroup} now={now} onFinished={noop} />)}</Seeded>,
  },
  { name: "GradeTool · không có tiêu chí", source: src("inbox/tools/GradeTool.tsx"), render: () => <Seeded seeds={[{ key: studioKeys.grading("l-asg"), data: { ...m.grading, criteria: [] } }, templates("GRADE"), noAssistant]}>{toolFrame(<GradeTool group={m.gradingGroup} now={now} onFinished={noop} />)}</Seeded> },
  {
    name: "CertificateTool · đủ và chưa đủ điều kiện",
    source: src("inbox/tools/CertificateTool.tsx"),
    note: "Phím A ở bất kỳ đâu ngoài ô nhập sẽ duyệt các dòng đã chọn (gọi API thật): công cụ nghe phím trên window.",
    render: () => (
      <Seeded seeds={[{ key: studioKeys.certRequests("c-db"), data: m.certRequests }, { key: studioKeys.certConditions("c-db"), data: m.certConditions }, { key: certNameKey, data: m.certNames }]}>
        {toolFrame(<CertificateTool group={m.certGroup} now={now} onFinished={noop} />)}
      </Seeded>
    ),
  },
  { name: "LinkOutTool · khoá bị trả về", source: src("inbox/tools/LinkOutTool.tsx"), render: () => <Seeded seeds={[{ key: studioKeys.reviewNotes("c-js"), data: m.reviewNotes }]}>{toolFrame(<LinkOutTool group={m.rejectedGroup} now={now} onFinished={noop} />)}</Seeded> },
  { name: "LinkOutTool · không có ghi chú", source: src("inbox/tools/LinkOutTool.tsx"), render: () => <Seeded seeds={[{ key: studioKeys.reviewNotes("c-js"), data: { reason: null, notes: [] } }]}>{toolFrame(<LinkOutTool group={m.rejectedGroup} now={now} onFinished={noop} />)}</Seeded> },
  { name: "LinkOutTool · ghi chú lỗi", source: src("inbox/tools/LinkOutTool.tsx"), render: () => <Seeded seeds={[{ key: studioKeys.reviewNotes("c-js"), state: "error" }]}>{toolFrame(<LinkOutTool group={m.rejectedGroup} now={now} onFinished={noop} />)}</Seeded> },
  ...([["một câu", ["q1"], 1], ["trả lời chung 3 câu", ["q1", "q2", "q3"], 3], ["chưa chọn câu nào", [], 0]] as const).map(
    ([label, ids, n]): Specimen => ({
      name: `AnswerComposer · ${label}`,
      source: src("inbox/tools/AnswerComposer.tsx"),
      render: () => (
        <Seeded seeds={[templates("QNA", ["Cảm ơn bạn đã hỏi!"])]}>
          <AnswerComposer questionIds={[...ids]} notifyCount={n} pastAnswers={m.pastAnswers} onSend={async () => ({ results: ids.map((questionId) => ({ questionId, answerId: "x", ok: true, error: null })) })} lessonLink={{ courseId: "c-db", lessonId: "l-q", title: m.questionsGroup.title }} now={now} />
        </Seeded>
      ),
    }),
  ),
  { name: "DoneLog · theo ngày", source: src("inbox/DoneLog.tsx"), render: () => <DoneLogDemo rows={m.activity} /> },
  { name: "DoneLog · trống", source: src("inbox/DoneLog.tsx"), render: () => <DoneLogDemo rows={[]} /> },
  { name: "DoneLog · đang tải", source: src("inbox/DoneLog.tsx"), render: () => <DoneLogDemo rows={undefined} loading /> },
  { name: "DoneLog · lỗi", source: src("inbox/DoneLog.tsx"), render: () => <DoneLogDemo rows={undefined} error /> },
];

const listSpecimens: Specimen[] = [
  { name: "CourseRow · đang bán", source: src("courses/CourseRow.tsx"), note: "Di chuột hoặc Tab vào dòng: mô tả nhường chỗ cho các nút thao tác.", render: () => <RowDemo course={m.courseLive} /> },
  { name: "CourseRow · đang bán, có thay đổi chờ gửi", source: src("courses/CourseRow.tsx"), render: () => <RowDemo course={m.coursePending} /> },
  { name: "CourseRow · nháp, không ảnh bìa", source: src("courses/CourseRow.tsx"), render: () => <RowDemo course={m.courseDraft} /> },
  { name: "CourseRow · chờ duyệt", source: src("courses/CourseRow.tsx"), render: () => <RowDemo course={m.courseReview} /> },
  { name: "CourseRow · bị trả về (3 góp ý)", source: src("courses/CourseRow.tsx"), render: () => <RowDemo course={m.courseNeedsFix} /> },
  { name: "CourseRow · đã lưu trữ", source: src("courses/CourseRow.tsx"), render: () => <RowDemo course={m.courseArchived} /> },
  { name: "CourseRow · tên rất dài, số lớn, đã chọn", source: src("courses/CourseRow.tsx"), render: () => <RowDemo course={m.courseLong} selected /> },
  { name: "CourseRow · vai trò Biên tập", source: src("courses/CourseRow.tsx"), render: () => <RowDemo course={m.courseEditorRole} /> },
  { name: "CourseRow · doanh thu đang tải", source: src("courses/CourseRow.tsx"), render: () => <RowDemo course={m.courseLive} revenue={undefined} /> },
  { name: "CourseTable · đủ trạng thái", source: src("courses/CourseTable.tsx"), render: () => <CourseTableDemo rows={m.courseRows} /> },
  { name: "CourseTable · đang tải", source: src("courses/CourseTable.tsx"), render: () => <CourseTableDemo rows={[]} loading /> },
  { name: "CourseTable · không khớp bộ lọc", source: src("courses/CourseTable.tsx"), render: () => <CourseTableDemo rows={[]}><p className="m-0 px-2 py-10 text-center text-[13.5px] text-fg-muted">Không có khoá nào khớp bộ lọc.</p></CourseTableDemo> },
  { name: "CourseFilterBar · chưa lọc", source: src("courses/CourseFilterBar.tsx"), render: () => <FilterBarDemo initial={noFilters} /> },
  { name: "CourseFilterBar · nhiều bộ lọc", source: src("courses/CourseFilterBar.tsx"), render: () => <FilterBarDemo initial={{ q: "cơ sở dữ liệu", lifecycle: ["LIVE", "NEEDS_FIX"], role: ["OWNER"], categoryId: "cat-biz" }} /> },
  { name: "InvitationList · hai lời mời", source: src("courses/InvitationList.tsx"), note: "Chấp nhận / Từ chối gọi API thật.", render: () => <Seeded seeds={[{ key: studioKeys.invitations, data: m.invitations }]}><InvitationList /></Seeded> },
  { name: "InvitationList · trống", source: src("courses/InvitationList.tsx"), render: () => <Seeded seeds={[{ key: studioKeys.invitations, data: [] }]}><InvitationList /></Seeded> },
  { name: "InvitationList · đang tải", source: src("courses/InvitationList.tsx"), render: () => <Seeded seeds={[{ key: studioKeys.invitations, state: "loading" }]}><InvitationList /></Seeded> },
  { name: "InvitationList · lỗi", source: src("courses/InvitationList.tsx"), render: () => <Seeded seeds={[{ key: studioKeys.invitations, state: "error" }]}><InvitationList /></Seeded> },
  {
    name: "CreateCourseDialog · mở bằng nút",
    source: src("editor/panels/CreateCourseDialog.tsx"),
    note: "Bấm Tạo sẽ gọi API thật.",
    render: () => <Seeded seeds={[{ key: ["courses", "categories"], data: m.categories }]}><Opener label="Tạo khoá học" variant="primary" render={(close) => <CreateCourseDialog onClose={close} />} /></Seeded>,
  },
  { name: "BulkBar · 3 khoá đã chọn", source: src("courses/BulkBar.tsx"), note: "position: fixed; giữ trong khung bằng transform.", render: () => <Contained height={120}><BulkBar count={3} canArchive onExport={noop} onArchive={noop} onClear={noop} /></Contained> },
  { name: "BulkBar · không lưu trữ được", source: src("courses/BulkBar.tsx"), render: () => <Contained height={120}><BulkBar count={1} canArchive={false} onExport={noop} onArchive={noop} onClear={noop} /></Contained> },
];

const workspaceSpecimens: Specimen[] = [
  ...([["nháp", m.courseDraft], ["chờ duyệt", m.courseReview], ["bị trả về", m.courseNeedsFix], ["thay đổi chờ gửi", m.coursePending]] as const).map(
    ([label, course]): Specimen => ({
      name: `StatusCard · ${label}`,
      source: src("course/overview/StatusCard.tsx"),
      render: () => <Seeded seeds={[{ key: studioKeys.reviewNotes(course.id), data: m.reviewNotes }]}><div className="max-w-[420px]"><StatusCard course={course} now={now} onAction={noop} submitting={null} /></div></Seeded>,
    }),
  ),
  { name: "StatusCard · đang gửi", source: src("course/overview/StatusCard.tsx"), render: () => <div className="max-w-[420px]"><StatusCard course={m.coursePending} now={now} onAction={noop} submitting={m.coursePending.id} /></div> },
  { name: "WorkCard · có việc", source: src("course/overview/WorkCard.tsx"), render: () => <div className="max-w-[420px]"><WorkCard courseId="c-db" inbox={m.inbox} loading={false} error={false} /></div> },
  { name: "WorkCard · hết việc", source: src("course/overview/WorkCard.tsx"), render: () => <div className="max-w-[420px]"><WorkCard courseId="c-py" inbox={m.inbox} loading={false} error={false} /></div> },
  { name: "WorkCard · đang tải / lỗi", source: src("course/overview/WorkCard.tsx"), render: () => <div className="grid max-w-[420px] gap-3"><WorkCard courseId="c-db" inbox={undefined} loading error={false} /><WorkCard courseId="c-db" inbox={null} loading={false} error /></div> },
  { name: "EditorOverview · vai trò Biên tập", source: src("course/overview/EditorOverview.tsx"), render: () => <EditorOverview course={m.courseEditorRole} /> },
  { name: "LearnerTable · ẩn danh, chưa học, lâu không học", source: src("course/learners/LearnerTable.tsx"), render: () => <LearnerTableDemo /> },
  { name: "LearnerTable · đang tải", source: src("course/learners/LearnerTable.tsx"), render: () => <LearnerTableDemo loading /> },
  { name: "LearnerTable · trống", source: src("course/learners/LearnerTable.tsx"), render: () => <LearnerTableDemo><p className="m-0 px-2 py-10 text-center text-[13.5px] text-fg-muted">Chưa có học viên nào vào khoá.</p></LearnerTableDemo> },
  { name: "LearnerDrawer · chờ chứng chỉ", source: src("course/learners/LearnerDrawer.tsx"), note: "fixed top-[98px] right-0: giữ trong khung bằng transform. Khi mount, ngăn kéo lấy focus và nghe Esc trên window.", render: () => <DrawerDemo /> },
  { name: "LearnerDrawer · ẩn danh", source: src("course/learners/LearnerDrawer.tsx"), render: () => <DrawerDemo row={m.learners[2]} /> },
  { name: "LearnerDrawer · tiến độ đang tải", source: src("course/learners/LearnerDrawer.tsx"), render: () => <DrawerDemo row={m.learners[3]} state="loading" /> },
  { name: "LearnerDrawer · tiến độ lỗi", source: src("course/learners/LearnerDrawer.tsx"), render: () => <DrawerDemo row={m.learners[4]} state="error" /> },
  { name: "QuizTable · đóng", source: src("course/quizzes/QuizTable.tsx"), note: "Chỉ bài đầu mở được (đã gieo dữ liệu); các bài khác giữ đóng thay vì gọi API.", render: () => <QuizTableDemo /> },
  { name: "QuizTable · mở tỉ lệ đúng", source: src("course/quizzes/QuizTable.tsx"), render: () => <QuizTableDemo initialOpen="qz1" /> },
  { name: "TeamTable · chủ khoá quản lý (chọn vai trò, đang chờ)", source: src("course/team/TeamTable.tsx"), render: () => <div className={tableFrame}><TeamTable members={m.team} canManage meId="u-me" onRole={() => new Promise((r) => setTimeout(r, 800))} onRemove={noop} onTransfer={noop} onRevoke={noop} /></div> },
  { name: "TeamTable · chỉ xem", source: src("course/team/TeamTable.tsx"), render: () => <div className={tableFrame}><TeamTable members={m.team} canManage={false} meId="u-khoa" onRole={resolved} onRemove={noop} onTransfer={noop} onRevoke={noop} /></div> },
  {
    name: "Cài đặt khoá (không render)",
    source: src("course/settings/CourseSettingsPage.tsx"),
    note: "Các khối cài đặt là hàm riêng trong trang (ActionRow không export) và trang đọc khoá qua useOutletContext: không có phần trình bày nào tách ra để đặt ở đây. Hộp điều kiện chứng chỉ ở mẫu bên cạnh.",
    render: () => <p className="m-0 text-[13px] text-fg-muted">Xem CertificateConditionsDialog.</p>,
  },
  {
    name: "CertificateConditionsDialog · mở bằng nút",
    source: src("inbox/tools/CertificateConditionsDialog.tsx"),
    render: () => (
      <Opener
        label="Sửa điều kiện"
        render={(close) => (
          <CertificateConditionsDialog
            courseId="c-db"
            courseTitle={m.courseLive.title}
            value={m.certConditions}
            impact={(v: CertificateConditionsRequest) => ({ pending: 4, eligible: v.minCompletionPercent <= 90 ? 3 : 2 })}
            onSave={() => new Promise((r) => setTimeout(r, 800))}
            onClose={close}
          />
        )}
      />
    ),
  },
];

const editorSpecimens: Specimen[] = [
  { name: "EditorTopBar · đã lưu hôm nay", source: src("editor/EditorTopBar.tsx"), bleed: true, render: () => <TopBarDemo state="savedToday" title="Chuẩn hoá 1NF, 2NF, 3NF" subtitle="Video · Chương 3 · Chuẩn hoá" /> },
  { name: "EditorTopBar · tên dài, đang lưu, không nút xoá", source: src("editor/EditorTopBar.tsx"), bleed: true, render: () => <TopBarDemo state="saving" title={m.LONG_TITLE} subtitle="Thông tin cơ bản" withDelete={false} /> },
  { name: "EditorTopBar · lưu lỗi", source: src("editor/EditorTopBar.tsx"), bleed: true, render: () => <TopBarDemo state="error" title="Bài tập: thiết kế lược đồ cho thư viện" subtitle="Bài tập" /> },
  { name: "FocusBar", source: src("editor/EditorTopBar.tsx"), bleed: true, render: () => <FocusBarDemo /> },
  ...([["chưa lưu (idle)", "idle"], ["đang lưu", "saving"], ["đã lưu hôm nay", "savedToday"], ["đã lưu ngày khác", "savedOld"], ["lỗi", "error"], ["xung đột", "conflict"]] as const).map(
    ([label, state]): Specimen => ({
      name: `AutosaveIndicator · ${label}`,
      source: src("editor/lib/AutosaveIndicator.tsx"),
      note: state === "idle" ? "Chỉ có một vùng sr-only trống." : state === "conflict" ? "Xung đột hiện y như lỗi thường." : undefined,
      render: () => <IndicatorDemo state={state} />,
    }),
  ),
  { name: "ReadinessRail · 3/4", source: src("editor/rail/ReadinessRail.tsx"), render: () => <RailDemoEditor readiness={m.readinessAlmost} /> },
  { name: "ReadinessRail · đủ, gửi duyệt được", source: src("editor/rail/ReadinessRail.tsx"), render: () => <RailDemoEditor readiness={m.readinessDone} /> },
  { name: "ReadinessRail · lỗi nhập liệu", source: src("editor/rail/ReadinessRail.tsx"), render: () => <RailDemoEditor readiness={m.readinessDone} errors={{ ...noErrors, title: true, price: true, outcomes: [{ index: 1, length: 140 }] }} /> },
  { name: "ReadinessRail · bị trả về, có góp ý", source: src("editor/rail/ReadinessRail.tsx"), render: () => <RailDemoEditor readiness={m.readinessDone} lifecycle="NEEDS_FIX" withNotes /> },
  { name: "ReadinessRail · đang duyệt (khoá)", source: src("editor/rail/ReadinessRail.tsx"), render: () => <RailDemoEditor readiness={m.readinessDone} lifecycle="IN_REVIEW" /> },
  { name: "ReadinessRail · Biên tập không gửi được", source: src("editor/rail/ReadinessRail.tsx"), render: () => <RailDemoEditor readiness={m.readinessDone} role="EDITOR" /> },
  { name: "ReadinessRail · đang tải / lỗi", source: src("editor/rail/ReadinessRail.tsx"), render: () => <div className="grid gap-4"><RailDemoEditor readiness={undefined} loading /><RailDemoEditor readiness={null} failed /></div> },
  { name: "TreeRow · có nội dung, đang mở, xem thử", source: src("editor/tree/TreeRow.tsx"), render: () => <TreeRowDemo lesson={lesson("l1", "Giới thiệu khoá học", "VIDEO", true)} dot="ok" current /> },
  { name: "TreeRow · thiếu nội dung, có góp ý, tên dài", source: src("editor/tree/TreeRow.tsx"), render: () => <TreeRowDemo lesson={lesson("l2", "Quan hệ nhiều–nhiều, bảng trung gian và khoá ghép trong thiết kế lược đồ", "ARTICLE")} dot="none" flagged /> },
  { name: "TreeRow · đang tải lên 62%", source: src("editor/tree/TreeRow.tsx"), render: () => <TreeRowDemo lesson={lesson("l3", "Chỉ mục B-Tree", "VIDEO")} dot="uploading" percent={62} /> },
  { name: "TreeRow · chưa biết, khoá", source: src("editor/tree/TreeRow.tsx"), render: () => <TreeRowDemo lesson={lesson("l4", "Bài kiểm tra chương 2", "QUIZ")} dot="unknown" locked /> },
  { name: "TreeRow · đang thêm (pending)", source: src("editor/tree/TreeRow.tsx"), render: () => <TreeRowDemo lesson={lesson("l5", "Bài tập: thiết kế lược đồ", "ASSIGNMENT")} dot="none" pending /> },
  { name: "TreeRow · đổi tên tại chỗ", source: src("editor/tree/TreeRow.tsx"), note: "InlineInput lấy focus khi mount.", render: () => <TreeRowDemo lesson={lesson("l6", "Tối ưu truy vấn với EXPLAIN", "VIDEO")} dot="ok" renaming /> },
  { name: "TreeFilter · mặc định", source: src("editor/tree/TreeFilter.tsx"), render: () => <TreeFilterDemo /> },
  { name: "TreeFilter · lọc thiếu nội dung, có chữ", source: src("editor/tree/TreeFilter.tsx"), render: () => <TreeFilterDemo initialKind="missing" initialQuery="chuẩn hoá" /> },
  {
    name: "StatusCircle · LessonDot",
    source: src("editor/ui/StatusGlyphs.tsx"),
    render: () => (
      <span className="flex items-center gap-3">
        <StatusCircle state="ok" /><StatusCircle state="part" fraction={0.3} /><StatusCircle state="part" fraction={0.8} /><StatusCircle state="todo" /><StatusCircle state="err" />
        <LessonDot state="ok" label="Có nội dung" /><LessonDot state="none" label="Thiếu nội dung" /><LessonDot state="unknown" label="Đang tải" /><LessonDot state="uploading" percent={40} label="Đang tải lên" />
      </span>
    ),
  },
  {
    name: "Field · gợi ý, lỗi, bộ đếm, ghi chú",
    source: src("editor/ui/fields.tsx"),
    render: () => (
      <div className="max-w-[420px]">
        <Field id="g-f1" label="Tên khoá học" counter="47/255" hint="Từ 5 đến 255 ký tự.">
          <input id="g-f1" aria-describedby="g-f1-d" defaultValue={m.courseLive.title} className={inputClass(false)} />
        </Field>
        <Field id="g-f2" label="Giá gốc" note="₫" error="Giá phải lớn hơn 0.">
          <input id="g-f2" aria-describedby="g-f2-d" aria-invalid defaultValue="0" className={inputClass(true)} />
        </Field>
        <Field id="g-f3" label="Danh mục">
          <select id="g-f3" className={inputClass(false)} defaultValue="cat-dev">{m.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        </Field>
      </div>
    ),
  },
  {
    name: "UnitInput · số có đơn vị trong ô",
    source: src("editor/ui/fields.tsx"),
    note: "Đơn vị nằm trong ô, nút tăng giảm nhỏ bên phải; phím mũi tên cũng tăng giảm. Giá trị luôn kẹp trong min–max.",
    render: function UnitInputSpecimen() {
      const [secondsValue, setSeconds] = useState(2);
      const [score, setScore] = useState(8);
      return (
        <div className="grid max-w-md grid-cols-2 gap-3">
          <Field id="g-u1" className="mb-0" label="Thời gian"><UnitInput id="g-u1" value={secondsValue} min={0.5} max={10} step={0.5} unit="giây" onChange={setSeconds} /></Field>
          <Field id="g-u2" className="mb-0" label="Điểm đạt"><UnitInput id="g-u2" value={score} min={1} max={10} step={0.5} unit="/10" onChange={setScore} /></Field>
          <Field id="g-u3" className="mb-0" label="Đã khoá"><UnitInput id="g-u3" value={256} unit="MB" disabled onChange={() => undefined} /></Field>
        </div>
      );
    },
  },
  {
    name: "Switch · bật, tắt, tắt hẳn",
    source: src("editor/ui/fields.tsx"),
    note: "Có id: nhãn vừa có htmlFor vừa có onClick, nên bấm nhãn có thể kích hoạt hai lần (thử ở dòng thứ tư).",
    render: () => (
      <div>
        <SwitchDemo initial text="Cho xem lại bài làm" />
        <SwitchDemo initial={false} text="Trộn thứ tự câu hỏi" />
        <SwitchDemo initial disabled text="Cấp chứng chỉ (đã khoá)" />
        <SwitchDemo initial={false} id="g-switch-id" text="Có id: bấm vào nhãn này" />
      </div>
    ),
  },
  { name: "Card", source: src("editor/ui/fields.tsx"), render: () => <Card title="Giá bán" note="₫, đã gồm VAT" lead="Học viên thấy giá khuyến mãi khi nó thấp hơn giá gốc."><p className="m-0 text-[13px] text-fg-muted">Nội dung thẻ.</p></Card> },
  { name: "LessonBits · TitleField (trống → lỗi)", source: src("editor/lessons/LessonBits.tsx"), render: () => <div className="max-w-[420px]"><TitleFieldDemo initial="" /></div> },
  { name: "LessonBits · PreviewSwitch", source: src("editor/lessons/LessonBits.tsx"), note: "Switch có id: bấm nhãn có thể kích hoạt hai lần.", render: () => <PreviewSwitchDemo /> },
  { name: "LessonBits · DropZone", source: src("editor/lessons/LessonBits.tsx"), render: () => <DropZone icon={Video} title="Kéo video vào đây" hint="MP4 hoặc MOV, tối đa 4 GB" action="Chọn video" accept="video/*" onFile={noop} /> },
  { name: "LessonBits · DropZone gọn", source: src("editor/lessons/LessonBits.tsx"), render: () => <DropZone icon={FileText} title="Thêm tệp đính kèm" hint="PDF, DOCX, ZIP" action="Chọn tệp" accept="*" onFile={noop} compact /> },
  { name: "LessonBits · UploadCard đang tải / xếp hàng / lỗi", source: src("editor/lessons/LessonBits.tsx"), render: () => <div className="max-w-[520px]">{uploadJobs.slice(0, 3).map((j) => <UploadCardDemo key={j.id} job={j} />)}</div> },
  { name: "LessonBits · FileCard", source: src("editor/lessons/LessonBits.tsx"), render: () => <div className="max-w-[520px]"><FileCard icon={Video} name="bai-03-chuan-hoa-1nf-2nf-3nf-ban-thu-lai-co-phu-de.mp4" meta="412 MB · 18:24" action="Thay video" onAction={noop} /><FileCard icon={FileText} name="de-bai.pdf" meta="1,2 MB" action="Thay tệp" onAction={noop} disabled /></div> },
  { name: "LessonBits · Section", source: src("editor/lessons/LessonBits.tsx"), render: () => <Section title="Câu hỏi trong video" note="3 câu" actions={<button type="button" className={btn("ghost", "sm")}><Plus aria-hidden />Thêm câu</button>}><p className="m-0 text-[13px] text-fg-muted">Nội dung mục.</p></Section> },
  {
    name: "QuizSettings · khoá học bị khoá (không lưu)",
    source: src("editor/lessons/QuizSettings.tsx"),
    note: "Bối cảnh editor giả với locked=true: autosave tắt, các ô vẫn sửa được. Số câu mỗi lượt 30 > 25 câu: lỗi tooMany.",
    render: () => (
      <EditorMock>
        <QuizSettings lessonId="qz2" quiz={{ lessonId: "qz2", numberOfQuestionPerQuizSession: 30, maxAttempt: 3, duration: 45, isReviewAllowed: true, isShowAnswersOnReview: false, shuffleQuestions: true, shuffleOptions: false, scoringMode: "HIGHEST" }} questionCount={25} questionsSettled={resolved} />
      </EditorMock>
    ),
  },
  { name: "UploadTray · đủ trạng thái", source: src("editor/lib/UploadTray.tsx"), note: "fixed góc phải dưới; giữ trong khung bằng transform.", render: () => <TrayDemo jobs={uploadJobs} /> },
  { name: "UploadTray · tất cả đã xong (tự ẩn sau 6 giây)", source: src("editor/lib/UploadTray.tsx"), render: () => <TrayDemo jobs={[uploadJobs[3]]} /> },
  { name: "CommandPalette · mở bằng nút", source: src("editor/tree/CommandPalette.tsx"), note: "Portal phủ trang, khoá cuộn body khi mở.", render: () => <Opener label="⌘K Mở bảng lệnh" render={(close) => <CommandPalette items={paletteItems} onClose={close} />} /> },
  {
    name: "PanelPrice · hợp lệ, có khuyến mãi",
    source: src("editor/panels/PanelPrice.tsx"),
    render: () => <EditorMock><FormDemo initial={{}} render={(form, onChange) => <PanelPrice form={form} errors={validateForm(form)} onChange={onChange} duration={612} />} /></EditorMock>,
  },
  {
    name: "PanelPrice · lỗi giá",
    source: src("editor/panels/PanelPrice.tsx"),
    render: () => <EditorMock><FormDemo initial={{ price: "0", discounted: "999000", hasCertificate: false }} render={(form, onChange) => <PanelPrice form={form} errors={validateForm(form)} onChange={onChange} duration={45} />} /></EditorMock>,
  },
  {
    name: "PanelInfo · hợp lệ",
    source: src("editor/panels/PanelInfo.tsx"),
    render: () => <Seeded seeds={[{ key: ["courses", "categories"], data: m.categories }]}><FormDemo initial={{}} render={(form, onChange) => <PanelInfo form={form} errors={validateForm(form)} onChange={onChange} duration={612} videoCount={36} />} /></Seeded>,
  },
  {
    name: "PanelInfo · thiếu tên, danh mục, mô tả",
    source: src("editor/panels/PanelInfo.tsx"),
    render: () => <Seeded seeds={[{ key: ["courses", "categories"], data: m.categories }]}><FormDemo initial={{ title: "SQL", categoryId: "", description: "" }} render={(form, onChange) => <PanelInfo form={form} errors={validateForm(form)} onChange={onChange} duration={0} videoCount={0} />} /></Seeded>,
  },
  {
    name: "GoalsCard · một mục quá 120 ký tự",
    source: src("editor/panels/GoalsCard.tsx"),
    render: () => <FormDemo initial={{ outcomes: ["Vẽ được sơ đồ ERD", "Chuẩn hoá lược đồ đến 3NF, phân biệt rõ phụ thuộc hàm, phụ thuộc bắc cầu và biết khi nào nên phi chuẩn hoá để tăng tốc độ đọc", "", "", ""] }} render={(form, onChange) => <GoalsCard form={form} errors={validateForm(form)} onChange={onChange} />} />,
  },
];

const certRowsPending = [certRow(0), certRow(1), certRow(2), certRow(3)];
const certApproved = certRowsPending.slice(0, 2).map((r) => ({ ...r, request: { ...r.request, status: "APPROVED" as const, approvedAt: m.hoursAgo(30), certificateUrl: "#" } }));
const certRejected = [certRow(2, { request: { ...m.certRequests[2], status: "REJECTED", rejectedAt: m.hoursAgo(50), rejectionReason: "Chưa hoàn thành bài tập cuối khoá và điểm kiểm tra chương 2 dưới mức yêu cầu của khoá học." } })];

const certNotifSpecimens: Specimen[] = [
  { name: "CertificateTable · chờ duyệt: đủ, chưa đủ, tên viết thường", source: src("certificates/CertificateTable.tsx"), render: () => <CertTableDemo status="PENDING" rows={certRowsPending} /> },
  { name: "CertificateTable · đang duyệt một dòng, lỗi một dòng", source: src("certificates/CertificateTable.tsx"), render: () => <CertTableDemo status="PENDING" rows={certRowsPending.slice(0, 2)} busy={["cr-1"]} errors={{ "cr-2": "Yêu cầu đã được người khác xử lý." }} /> },
  { name: "CertificateTable · đang nhập lý do từ chối", source: src("certificates/CertificateTable.tsx"), render: () => <CertTableDemo status="PENDING" rows={[certRowsPending[2]]} rejecting="cr-3" /> },
  { name: "CertificateTable · đã cấp", source: src("certificates/CertificateTable.tsx"), render: () => <CertTableDemo status="APPROVED" rows={certApproved} /> },
  { name: "CertificateTable · từ chối, lý do dài", source: src("certificates/CertificateTable.tsx"), render: () => <CertTableDemo status="REJECTED" rows={certRejected} /> },
  { name: "StatusTabs · có số", source: src("certificates/StatusTabs.tsx"), render: () => <StatusTabs value="PENDING" counts={{ PENDING: 4, APPROVED: 1_284, REJECTED: 0 }} hrefFor={(s) => `/instructor/certificates?status=${s}`} /> },
  { name: "StatusTabs · số đang tải", source: src("certificates/StatusTabs.tsx"), render: () => <StatusTabs value="REJECTED" counts={{ PENDING: undefined, APPROVED: undefined, REJECTED: undefined }} hrefFor={() => "#"} /> },
  { name: "CourseFilterMenu", source: src("certificates/CourseFilterMenu.tsx"), render: () => <CourseFilterMenuDemo /> },
  { name: "CertificateBulkBar · 2 đã chọn", source: src("certificates/CertificateBulkBar.tsx"), note: "position: fixed; giữ trong khung bằng transform.", render: () => <Contained height={120}><CertificateBulkBar count={2} onApprove={noop} onClear={noop} /></Contained> },
  { name: "CertificateBulkBar · đang chạy", source: src("certificates/CertificateBulkBar.tsx"), render: () => <Contained height={120}><CertificateBulkBar count={12} running onApprove={noop} onClear={noop} /></Contained> },
  ...m.notifications.map(
    (n): Specimen => ({
      name: `NotificationRow · ${n.type} · ${n.isRead ? "đã đọc" : "chưa đọc"}`,
      source: src("notifications/NotificationRow.tsx"),
      note: n.type === "PAYMENT_SUCCEEDED" ? "Loại ngoài danh sách giảng viên: không có cột điểm đến." : undefined,
      render: () => <NotifRowDemo n={n} />,
    }),
  ),
  { name: "NotificationRow · đã chọn, tô từ khoá", source: src("notifications/NotificationRow.tsx"), render: () => <NotifRowDemo n={m.notifications[1]} selected highlight="nhiều–nhiều" /> },
  { name: "NotificationRow · đang xử lý", source: src("notifications/NotificationRow.tsx"), render: () => <NotifRowDemo n={m.notifications[0]} busy /> },
  { name: "NotificationFilterRail · tất cả", source: src("notifications/NotificationFilterRail.tsx"), render: () => <RailDemo /> },
  { name: "NotificationFilterRail · chưa đọc + một loại", source: src("notifications/NotificationFilterRail.tsx"), render: () => <RailDemo initial={{ filter: "unread", type: "COURSE_QUESTION_CREATED" }} /> },
  { name: "NotificationFilterRail · số đang tải", source: src("notifications/NotificationFilterRail.tsx"), render: () => <RailDemo counts={null} /> },
  { name: "NotificationToolbar · chưa chọn", source: src("notifications/NotificationToolbar.tsx"), render: () => <ToolbarDemo /> },
  { name: "NotificationToolbar · đã chọn 3", source: src("notifications/NotificationToolbar.tsx"), render: () => <ToolbarDemo selectedCount={3} /> },
];

const profileSpecimens: Specimen[] = [
  ...([["không có thay đổi", "clean"], ["có thay đổi", "dirty"], ["đang lưu", "saving"], ["có lỗi", "invalid"], ["hồ sơ mới", "fresh"]] as const).map(
    ([label, state]): Specimen => ({
      name: `SaveBar · ${label}`,
      source: src("profile/SaveBar.tsx"),
      note: state === "clean" ? "sticky bottom-0: đặt trong khung cuộn riêng để nó bám đáy khung, không bám trang. Khi mount, nó đặt data-fab-lift lên body." : undefined,
      render: () => <SaveBarDemo state={state} errorCount={state === "invalid" ? 2 : 0} />,
    }),
  ),
  { name: "PublicSection", source: src("profile/ProfileSections.tsx"), render: () => <ProfileDemo which="public" /> },
  { name: "PublicSection · thiếu tên", source: src("profile/ProfileSections.tsx"), render: () => <ProfileDemo which="public" errors={{ name: "name" }} /> },
  { name: "PrivateSection · số điện thoại sai", source: src("profile/ProfileSections.tsx"), render: () => <ProfileDemo which="private" errors={{ phone: "phone" }} /> },
  { name: "PrivateSection · đang lưu (disabled)", source: src("profile/ProfileSections.tsx"), render: () => <ProfileDemo which="private" disabled /> },
  { name: "ProfileRail", source: src("profile/ProfileRail.tsx"), note: "Theo dõi các mục #profile-* bằng IntersectionObserver; ở đây không có mục nào nên luôn đánh dấu mục đầu.", render: () => <div className="w-[240px]"><ProfileRail /></div> },
];

export const studioSections: GallerySection[] = [
  { id: "studio-shell", title: "Studio · Khung & điều hướng", group: "Studio", specimens: shell },
  { id: "studio-overview", title: "Studio · Tổng quan & biểu đồ", group: "Studio", specimens: overviewSpecimens },
  { id: "studio-inbox", title: "Studio · Hộp việc", group: "Studio", specimens: inboxSpecimens },
  { id: "studio-courses", title: "Studio · Danh sách khoá", group: "Studio", specimens: listSpecimens },
  { id: "studio-course", title: "Studio · Không gian khoá học", group: "Studio", specimens: workspaceSpecimens },
  { id: "studio-editor", title: "Studio · Trình soạn", group: "Studio", specimens: editorSpecimens },
  { id: "studio-cert-notif", title: "Studio · Chứng chỉ & thông báo", group: "Studio", specimens: certNotifSpecimens },
  { id: "studio-profile", title: "Studio · Hồ sơ", group: "Studio", specimens: profileSpecimens },
];
