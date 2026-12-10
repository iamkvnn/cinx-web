import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import type { InboxGroup } from "@/shared/types";

/** "4 bài nộp", "4 câu hỏi · 3 người cùng hỏi", "6 yêu cầu · 4 đủ điều kiện"… built from the group's numbers. */
export function useCountLabel(group: InboxGroup) {
  const { t } = useTranslation("studio");
  if (group.kind === "QUESTIONS" && group.upvotes > 0) return t("inbox.count.questionsUp", { count: group.count, up: group.upvotes });
  if (group.kind === "CERTIFICATES") return t("inbox.count.CERTIFICATES", { count: group.count, eligible: group.eligible });
  return t(`inbox.count.${group.kind}`, { count: group.count });
}

/**
 * The card and tool title. The server sends the target's own title (the lesson for GRADING, QUESTIONS and
 * QUIZ_ESSAYS, the course for the rest; contract § Changes 2); the client adds the kind: "Bài tập · …",
 * "Đánh giá chưa phản hồi", "Chứng chỉ chờ duyệt".
 */
export function groupTitle(group: InboxGroup, t: TFunction) {
  return t(`groupTitle.${group.kind}`, { title: group.title });
}
