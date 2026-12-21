import { useRef, useState, type DragEvent } from "react";
import { GripVertical, Image as ImageIcon, Plus, RotateCcw, Trash2, Upload, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { CourseImageApi } from "@/shared/api/endpoints/course-api";
import { CourseEditorApi } from "@/shared/api/endpoints/editor-api";
import type { CourseImageResponse } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { btn } from "../../ui/classes";
import { useEditor } from "../editor-context";
import { percentOf, useUploadJobs } from "../lib/upload-store";
import { Card } from "../ui/fields";
import { acceptFileTypes, COURSE_IMAGE_TYPES, hasAllowedFileType } from "@/shared/lib/upload-policy";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** Ảnh bìa (ew-editor ?cover): a 16:8 stage, a filmstrip of numbered thumbs (drag to reorder, the first is the cover). */
export function IntroGallery({ images }: { images: CourseImageResponse[] }) {
  const { t } = useTranslation("studio");
  const { courseId, locked, uploads, toasts, tracker, refreshCourse, refreshReadiness } = useEditor();
  const jobs = useUploadJobs(uploads).filter((j) => j.kind === "image");
  const addRef = useRef<HTMLInputElement>(null);
  const replaceRef = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [order, setOrder] = useState<string[] | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const byId = new Map(images.flatMap((i) => (i.id ? [[i.id, i] as const] : [])));
  const serverIds = images.flatMap((i) => (i.id ? [i.id] : []));
  const ids = (order ?? serverIds).filter((id) => byId.has(id));
  const shownId = selected && ids.includes(selected) ? selected : ids[0];
  const stage = shownId ? byId.get(shownId) : undefined;

  const done = async () => {
    await refreshCourse();
    refreshReadiness();
  };

  function accept(files: FileList | File[] | null): File[] {
    const picked = Array.from(files ?? []);
    const hasUnsupported = picked.some((file) => !hasAllowedFileType(file.type, COURSE_IMAGE_TYPES));
    const tooLarge = picked.some((file) => hasAllowedFileType(file.type, COURSE_IMAGE_TYPES) && file.size > MAX_IMAGE_BYTES);
    setError(hasUnsupported ? t("editor.intro.imageType") : tooLarge ? t("editor.intro.imageTooBig") : null);
    return picked.filter((file) => hasAllowedFileType(file.type, COURSE_IMAGE_TYPES) && file.size <= MAX_IMAGE_BYTES);
  }

  function add(files: FileList | File[] | null) {
    for (const file of accept(files)) {
      uploads.start({
        file,
        kind: "image",
        link: async (fileKey) => {
          await CourseImageApi.uploadCourseImages(courseId, { images: [{ fileKey }] });
          await done();
        },
      });
    }
  }

  function replace(files: FileList | null) {
    const imageId = shownId;
    const [file] = accept(files);
    if (!file || !imageId) return;
    uploads.start({
      file,
      kind: "image",
      link: async (fileKey) => {
        await CourseImageApi.updateCourseImage(courseId, imageId, { fileKey });
        await done();
      },
    });
  }

  async function remove(imageId: string) {
    try {
      await tracker.track(`image-${imageId}`, () => CourseImageApi.deleteCourseImage(courseId, imageId));
      await done();
    } catch {
      toasts.push({ text: t("editor.errors.failed"), tone: "error", action: { label: t("common.retry"), onClick: () => void remove(imageId) } });
    }
  }

  async function reorder(next: string[]) {
    setOrder(next);
    try {
      await tracker.track("images-order", () => CourseEditorApi.orderImages(courseId, { imageIds: next }));
      await done();
    } catch {
      toasts.push({ text: t("editor.intro.orderFailed"), tone: "error" });
    } finally {
      setOrder(null);
    }
  }

  function moveTo(id: string, before: string | null) {
    const rest = ids.filter((x) => x !== id);
    const at = before ? rest.indexOf(before) : rest.length;
    const next = [...rest.slice(0, at < 0 ? rest.length : at), id, ...rest.slice(at < 0 ? rest.length : at)];
    if (next.join() !== ids.join()) void reorder(next);
  }

  const onThumbDrop = (e: DragEvent<HTMLElement>, targetId: string) => {
    e.preventDefault();
    if (!dragId || dragId === targetId) return setDragId(null);
    const rect = e.currentTarget.getBoundingClientRect();
    const index = ids.indexOf(targetId);
    moveTo(dragId, e.clientX < rect.left + rect.width / 2 ? targetId : (ids[index + 1] ?? null));
    setDragId(null);
  };

  const pickers = (
    <>
      <input ref={addRef} type="file" accept={acceptFileTypes(COURSE_IMAGE_TYPES)} multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
      <input ref={replaceRef} type="file" accept={acceptFileTypes(COURSE_IMAGE_TYPES)} hidden onChange={(e) => { replace(e.target.files); e.target.value = ""; }} />
    </>
  );

  const empty = ids.length === 0 && jobs.length === 0;
  return (
    <Card title={t("editor.intro.cover")} note={empty ? t("editor.intro.coverNeed") : t("editor.intro.coverCount", { count: ids.length })} lead={t("editor.intro.coverLead")}>
      {pickers}
      {error ? <p role="alert" className="m-0 mb-2.5 text-xs font-medium text-bad">{error}</p> : null}
      {empty ? (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); add(e.dataTransfer.files); }}
          className="grid justify-items-center gap-2 rounded-xl border-[1.5px] border-dashed border-line-strong px-5 py-11 text-center text-[13px] leading-relaxed text-fg-muted"
        >
          <ImageIcon aria-hidden className="size-8 text-line-strong" strokeWidth={1.5} />
          <b className="text-[15px] font-semibold text-fg">{t("editor.intro.coverEmpty")}</b>
          {t("editor.intro.coverRules")}
          <button type="button" disabled={locked} onClick={() => addRef.current?.click()} className={btn("primary", "md", "mt-1.5")}><Upload aria-hidden />{t("editor.intro.chooseImage")}</button>
        </div>
      ) : (
        <>
          {stage ? (
            <div className="group relative aspect-[16/8] overflow-hidden rounded-xl bg-soft">
              <img src={stage.imageUrl} alt="" className="block size-full object-cover" />
              <span className="absolute left-3 top-3 rounded-[7px] bg-ink/80 px-2.5 py-[5px] text-xs font-semibold leading-none text-white">
                {ids.indexOf(shownId!) === 0 ? t("editor.intro.coverBadge") : t("editor.intro.imageN", { n: ids.indexOf(shownId!) + 1 })}
              </span>
              {locked ? null : (
                <span className="absolute right-3 top-3 flex gap-1.5">
                  <button type="button" onClick={() => replaceRef.current?.click()} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-surface/95 px-3 text-[12.5px] font-semibold shadow-sm hover:bg-surface [&_svg]:size-3.5"><Upload aria-hidden />{t("editor.intro.replaceImage")}</button>
                  <button type="button" onClick={() => void remove(shownId!)} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-surface/95 px-3 text-[12.5px] font-semibold shadow-sm hover:bg-surface [&_svg]:size-3.5"><Trash2 aria-hidden />{t("editor.intro.removeImage")}</button>
                </span>
              )}
            </div>
          ) : null}
          <ul className="m-0 mt-3 flex list-none gap-2.5 overflow-x-auto p-0 pb-0.5" aria-label={t("editor.intro.cover")}>
            {ids.map((id, index) => (
              <li
                key={id}
                draggable={!locked}
                onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", id); setDragId(id); }}
                onDragEnd={() => setDragId(null)}
                onDragOver={(e) => dragId && e.preventDefault()}
                onDrop={(e) => onThumbDrop(e, id)}
                className={cn("group/th relative aspect-video w-32 shrink-0 overflow-hidden rounded-[9px] bg-soft shadow-[0_0_0_1px_var(--color-line)]", id === shownId && "shadow-[0_0_0_2px_var(--color-brand)]", dragId === id && "opacity-45")}
              >
                <button
                  type="button"
                  onClick={() => setSelected(id)}
                  onKeyDown={(e) => {
                    if (locked || !e.altKey || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
                    e.preventDefault();
                    const to = index + (e.key === "ArrowLeft" ? -1 : 1);
                    if (to >= 0 && to < ids.length) moveTo(id, e.key === "ArrowLeft" ? ids[to] : (ids[to + 1] ?? null));
                  }}
                  aria-label={t("editor.intro.imageN", { n: index + 1 })}
                  aria-current={id === shownId}
                  className="block size-full focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand/40"
                >
                  <img src={byId.get(id)?.imageUrl} alt="" className="block size-full object-cover" />
                </button>
                {locked ? null : <span aria-hidden className="absolute left-[5px] top-[5px] hidden size-[18px] place-items-center rounded-[5px] bg-surface/90 text-fg-muted group-hover/th:grid [&_svg]:size-3"><GripVertical /></span>}
                <span aria-hidden className="absolute bottom-[5px] right-[5px] h-[18px] min-w-[18px] rounded-[5px] bg-ink/80 px-[5px] text-center text-xs font-semibold leading-[18px] text-white">{index + 1}</span>
              </li>
            ))}
            {jobs.map((job) => (
              <li key={job.id} className="relative grid aspect-video w-32 shrink-0 place-content-center justify-items-center gap-1.5 rounded-[9px] bg-canvas px-2 text-center text-xs font-medium text-fg-muted shadow-[0_0_0_1px_var(--color-line)]">
                {job.status === "error" ? (
                  <>
                    <span className="text-bad">{job.failedAt === "link" ? t("editor.tray.linkFailed") : t("editor.upload.failedAt", { p: percentOf(job) })}</span>
                    <span className="flex gap-1">
                      <button type="button" onClick={() => uploads.retry(job.id)} className="inline-flex h-6 items-center gap-1 rounded-md bg-surface px-2 text-xs font-semibold shadow-[inset_0_0_0_1px_var(--color-line)] [&_svg]:size-3"><RotateCcw aria-hidden />{t("common.retry")}</button>
                      <button type="button" onClick={() => uploads.cancel(job.id)} aria-label={`${t("common.cancel")} ${job.name}`} className="grid size-6 place-items-center rounded-md hover:bg-soft [&_svg]:size-3"><X aria-hidden /></button>
                    </span>
                  </>
                ) : (
                  <>
                    {t("editor.upload.percent", { p: percentOf(job) })}
                    <span role="progressbar" aria-label={job.name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percentOf(job)} className="block h-1 w-[70%] overflow-hidden rounded-full bg-soft"><i className="block h-full bg-brand" style={{ width: `${percentOf(job)}%` }} /></span>
                  </>
                )}
              </li>
            ))}
            {locked ? null : (
              <li className="shrink-0">
                <button type="button" onClick={() => addRef.current?.click()} className="grid aspect-video w-32 place-content-center justify-items-center gap-1 rounded-[9px] border-[1.5px] border-dashed border-line-strong text-xs font-semibold text-fg-muted hover:bg-canvas [&_svg]:size-[18px]">
                  <Plus aria-hidden />
                  {t("editor.intro.addImage")}
                </button>
              </li>
            )}
          </ul>
        </>
      )}
    </Card>
  );
}
