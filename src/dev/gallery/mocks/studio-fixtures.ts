import type { QueryKey } from "@tanstack/react-query";
import type { CommentTemplate, InstructorCourseRow } from "@/shared/types";
import { assistantKeys } from "@/features/assistant/queries";
import { studioKeys } from "@/features/instructor/lib/studio-keys";
import type { Metric } from "@/features/instructor/course/overview/MetricTabs";
import { fromCourse, validateForm } from "@/features/instructor/editor/lib/course-form";
import * as m from "./studio-data";
import type { Seed } from "./studio-query";

// Non-component helpers shared by the studio section and its demo wrappers.

export const noop = () => {};
export const resolved = () => Promise.resolve();

/** The white hairline frame the studio tables sit in. */
export const tableFrame = "overflow-x-auto rounded-xl bg-surface shadow-[0_0_0_1px_var(--color-line)]";

/** The editor form of the mock course is valid: every error off. */
export const noErrors = validateForm(fromCourse(m.editorCourse));

/** "Doanh thu 30N" of a row: only the owner sees it. */
export const rowRevenue = (c: InstructorCourseRow) => (c.myRole !== "OWNER" ? null : (m.revenue.byCourse.find((b) => b.courseId === c.id) ?? { gross: 0 }));

export const metrics: Metric[] = [
  { key: "learners", label: "Học viên mới", value: "214", sub: "▲ 18,9% so với 30 ngày trước", tone: "up", chartable: true },
  { key: "revenue", label: "Doanh thu", value: "31,4 tr ₫", sub: "▼ 4,2% so với 30 ngày trước", tone: "down", chartable: true },
  { key: "completion", label: "Hoàn thành", value: "38%", sub: "487 học viên", chartable: false },
  { key: "rating", label: "Đánh giá trung bình của học viên trong kỳ", value: "4,7", sub: "312 đánh giá", chartable: false },
];
export const metricsZero: Metric[] = metrics.map((x) => ({ ...x, value: "0", sub: "Chưa có số liệu", tone: "dim" as const }));

/** Comment templates of one kind, as the template popovers read them. */
export const templates = (kind: CommentTemplate["kind"], items: string[] = []): Seed => ({
  key: studioKeys.templates(kind),
  data: items.map((content, i): CommentTemplate => ({ id: `${kind}-${i}`, kind, content, createdAt: m.hoursAgo(24 * (i + 1)) })),
});

/** The grading assistant switched off, as it is by default. */
export const noAssistant: Seed = { key: assistantKeys.capabilities("instructor_grading"), data: { persona: "", policyAccepted: true, capabilities: [] } };

/** useLearnerNames' key for the mock certificate requests (sorted, comma-joined ids). */
export const certNameKey: QueryKey = studioKeys.learners("c-db", [...new Set(m.certRequests.map((r) => r.userId ?? ""))].sort().join(","));
