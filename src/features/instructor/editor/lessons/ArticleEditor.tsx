import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Eye, FileText, RefreshCw } from "lucide-react";
import { LessonAiEntry } from "../../lesson-ai/LessonAiEntry";
import { useTranslation } from "react-i18next";
import { ArticleLessonApi } from "@/shared/api/endpoints/course-api";
import { btn } from "../../ui/classes";
import { studioKeys } from "../../lib/studio-keys";
import { useEditor } from "../editor-context";
import { orNull404 } from "../editor-data";
import type { FlatLesson } from "../editor-model";
import { formatSize } from "../lib/format";
import { useUploadJobs } from "../lib/upload-store";
import { linkArticle } from "./content-links";
import { DropZone, FileCard, PreviewSwitch, Section, TitleField, UploadCard } from "./LessonBits";
import { PrerequisitesSection } from "./PrerequisitesSection";
import { KIND_TINT } from "../ui/kind-tint";
import { useLessonMeta } from "./use-lesson-meta";

const ACCEPT = ".pdf,application/pdf";

/** Bài đọc (ew-editor ?art): a PDF the learner reads on the lesson page (the server refuses any other type); the instructor can open it here. */
export function ArticleEditor({ lesson }: { lesson: FlatLesson }) {
  const { t, i18n } = useTranslation("studio");
  const { courseId, locked, uploads, toasts, refreshReadiness } = useEditor();
  const qc = useQueryClient();
  const meta = useLessonMeta(lesson);
  const article = useQuery({
    queryKey: studioKeys.editorArticle(courseId, lesson.id),
    queryFn: ({ signal }) => orNull404(() => ArticleLessonApi.getArticleByLessonId(courseId, lesson.id, { signal })),
    staleTime: 30_000,
    retry: false,
  });
  const job = useUploadJobs(uploads).find((j) => j.lessonId === lesson.id && j.kind === "article" && j.status !== "done");
  const replaceRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState(false);
  const data = article.data;

  function pick(file: File) {
    if (file.type !== "application/pdf") {
      toasts.push({ text: t("editor.article.badType"), tone: "error" });
      return;
    }
    uploads.start({
      file,
      kind: "article",
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      link: (fileKey) => linkArticle({ courseId, qc, refreshReadiness }, lesson.id, file, fileKey),
    });
  }

  let body;
  if (article.isPending) body = <span aria-busy className="skeleton block h-16 rounded-xl" />;
  else if (article.isError) {
    body = (
      <div role="alert" className="flex items-center gap-2.5 text-[13.5px] text-fg-muted">
        {t("editor.lesson.loadFailed")}
        <button type="button" onClick={() => void article.refetch()} className={btn("ghost", "sm")}><RefreshCw aria-hidden />{t("common.retry")}</button>
      </div>
    );
  } else if (data?.articleUrl) {
    body = (
      <>
        <FileCard
          icon={FileText}
          name={data.fileName ?? "file"}
          meta={[data.fileSize ? formatSize(data.fileSize, i18n.language) : null, data.fileType?.split("/").pop()?.toUpperCase(), t("editor.video.uploaded")].filter(Boolean).join(" · ")}
          action={t("editor.article.replace")}
          onAction={() => replaceRef.current?.click()}
          disabled={locked || Boolean(job)}
        >
          <button type="button" onClick={() => setPreview((open) => !open)} aria-expanded={preview} className={btn("ghost", "md", "h-9")}>
            <Eye aria-hidden />{preview ? t("editor.article.hidePreview") : t("editor.article.preview")}
          </button>
          <a href={data.articleUrl} target="_blank" rel="noreferrer" className={btn("ghost", "md", "h-9")}><ExternalLink aria-hidden />{t("editor.article.open")}</a>
        </FileCard>
        {preview ? <iframe src={data.articleUrl} title={data.fileName ?? t("editor.group.article")} className="mt-3 block h-[70vh] min-h-[420px] w-full rounded-xl border-0 bg-white ring-1 ring-line" /> : null}
        <input ref={replaceRef} type="file" accept={ACCEPT} hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) pick(f); e.target.value = ""; }} />
      </>
    );
  } else if (!job) {
    body = <DropZone icon={FileText} title={t("editor.article.drop")} hint={t("editor.article.hint")} action={t("editor.article.choose")} accept={ACCEPT} onFile={pick} compact />;
  }

  return (
    <div>
      <Section title={t("editor.group.article")} info={t("editor.article.hint")} icon={FileText} tone={KIND_TINT.ARTICLE} actions={job || !article.isSuccess ? undefined : <LessonAiEntry courseId={courseId} lessonId={lesson.id} lessonTitle={lesson.title} lessonType="ARTICLE" hasMedia={Boolean(data?.articleUrl)} aiAssisted={Boolean(data?.aiAssisted)} />}>
        <TitleField value={meta.title} onChange={meta.setTitle} invalid={!meta.valid} />
        {job ? <UploadCard job={job} store={uploads} /> : null}
        {body}
        <PreviewSwitch checked={meta.isPreview} onChange={meta.setIsPreview} />
      </Section>
      <PrerequisitesSection lesson={lesson} />
    </div>
  );

}
