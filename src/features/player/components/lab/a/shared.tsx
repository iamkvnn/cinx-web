import { useTranslation } from "react-i18next";
import type { JourneyLesson } from "@/features/catalog/components/course/course-model";

/** "CHƯƠNG 2 · BÀI 4/7 · LAB", as the player's lesson head says it. */
export function Eyebrow({ lesson, chapterSize }: { lesson: JourneyLesson; chapterSize: number }) {
  const { t } = useTranslation("player");
  return (
    <span className="text-xs font-extrabold uppercase tracking-wider text-brand">
      {t("lab.eyebrow", { c: lesson.chapter, b: lesson.index, n: chapterSize })}
    </span>
  );
}
