import { ArrowRight, FileText } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ArticleLessonResponse } from "@/shared/types";

/** The document frame; completion is the head's "Đánh dấu đã đọc" (the one manual completion). */
export function ArticleLesson({ article, title }: { article: ArticleLessonResponse | null; title: string }) {
  const { t } = useTranslation("player");
  if (!article?.articleUrl) {
    return <div className="grid aspect-[16/10] place-items-center rounded-[18px] bg-surface text-sm font-semibold text-fg-muted shadow-[0_0_0_1px_var(--color-line)]">{t("article.empty")}</div>;
  }
  return (
    <div className="overflow-hidden rounded-[18px] bg-surface font-learn shadow-[0_0_0_1px_var(--color-line)]">
      <div className="flex h-12 items-center gap-2.5 px-4 text-[13px] font-semibold text-fg-subtle shadow-[0_1px_0_var(--color-line)]">
        <FileText aria-hidden className="size-4" />
        <b className="min-w-0 truncate font-extrabold text-fg">{article.fileName || title}</b>
        <span className="flex-1" />
        <a href={article.articleUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-extrabold text-brand hover:underline">
          {t("article.open")}<ArrowRight aria-hidden className="size-4" />
        </a>
      </div>
      <iframe src={article.articleUrl} title={title} className="block h-[calc(100vh-300px)] min-h-[420px] w-full border-0 bg-white" />
    </div>
  );
}
