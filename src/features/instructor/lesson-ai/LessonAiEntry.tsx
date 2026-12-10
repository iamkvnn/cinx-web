import { Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge } from "@/shared/ui/Badge";
import { Tooltip } from "@/shared/ui/Tooltip";
import { useEditor } from "../editor/editor-context";
import { useCompanionAvailable } from "../companion/available";
import { useCompanion } from "../companion/store";
import { btn } from "../ui/classes";
import { useLessonDraft } from "./queries";

interface LessonAiEntryProps {
  courseId: string;
  lessonId: string;
  lessonTitle: string;
  lessonType: "VIDEO" | "ARTICLE";
  /** the lesson already holds a video or file */
  hasMedia: boolean;
  /** that media came from an AI build the instructor attached */
  aiAssisted: boolean;
}

/**
 * "Tạo bằng AI" on an empty VIDEO or ARTICLE lesson: it opens CozX's column with the request typed in, for the instructor to
 * send. On a lesson that holds a draft it opens the draft's panel; on one whose media came from a draft, the AI label too.
 * Hidden while the course is locked and where the plan has no CozX column.
 */
export function LessonAiEntry({ courseId, lessonId, lessonTitle, lessonType, hasMedia, aiAssisted }: LessonAiEntryProps) {
  const { t } = useTranslation("studio");
  const { locked } = useEditor();
  const available = useCompanionAvailable();
  const draft = useLessonDraft(courseId, lessonId, !locked && available);
  if (locked) return null;

  const attached = hasMedia && aiAssisted;
  const reopen = Boolean(draft.data);
  const showButton = available && draft.isSuccess && (attached ? reopen : !hasMedia);
  const open = () => {
    const store = useCompanion.getState();
    if (reopen) {
      store.set({ open: true, tab: "chat" });
      store.openDraft();
    } else store.ask(t(lessonType === "VIDEO" ? "companion.ask.video" : "companion.ask.reading", { title: lessonTitle }));
  };
  return (
    <>
      {attached ? <Tooltip content={t("lessonAi.aiLabel")}><Badge tone="ai" size="md" tabIndex={0}><Sparkles aria-hidden />AI</Badge></Tooltip> : null}
      {showButton ? <button type="button" onClick={open} className={btn(attached ? "ghost" : "soft", "sm")}><Sparkles aria-hidden />{reopen ? t("lessonAi.openDraft") : t("lessonAi.entry")}</button> : null}
    </>
  );
}
