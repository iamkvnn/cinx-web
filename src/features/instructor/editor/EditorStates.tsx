import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router";
import { CloudOff, Layers, ListTree, Plus, RefreshCw, SearchX, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { btn } from "../ui/classes";
import { useCompanionAvailable } from "../companion/available";
import { useCompanionWidth } from "../companion/store";
import { useMediaQuery } from "../course/course-context";

const blank = "grid justify-items-center gap-2.5 px-6 py-20 text-center [&>svg]:size-10 [&>svg]:text-line-strong";

/** The workspace while the draft and the curriculum load (ew-editor ?load): the shell's own columns, so nothing moves when it arrives. */
export function EditorSkeleton() {
  const column = useCompanionAvailable();
  const companionWidth = useCompanionWidth();
  const wide = useMediaQuery("(min-width: 1280px)");
  const right = column ? `${wide ? companionWidth : 72}px` : "300px";
  return (
    <div aria-busy className="h-full min-h-0 bg-canvas">
      <div className="grid h-full min-h-0 grid-cols-[312px_minmax(0,1fr)] max-[899px]:grid-cols-1">
        <div className="grid content-start gap-2.5 p-3 max-[899px]:hidden">
          {Array.from({ length: 9 }, (_, i) => <Skeleton key={i} className="h-7" />)}
        </div>
        <div className="grid min-h-0 grid-cols-1 ed:grid-cols-[minmax(0,1fr)_var(--right)] ed:gap-3 ed:pl-3" style={{ "--right": right } as CSSProperties}>
          <div className="grid content-start gap-4 bg-surface px-9 py-6 ed:my-3 ed:rounded-md ed:shadow-xs ed:ring-1 ed:ring-line max-sm:px-4">
            <Skeleton className="h-5 w-56" />
            <Skeleton className="h-12" />
            <Skeleton className="h-[300px]" />
            <Skeleton className="h-[120px]" />
          </div>
          <div className={column ? "m-3 ml-0 rounded-xl bg-surface p-4 ring-1 ring-line max-ed:hidden" : "grid content-start gap-2.5 p-4 max-ed:hidden"}>
            <Skeleton className="h-[22px] w-[70%]" />
            {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="mt-2.5 h-[30px]" />)}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Nothing loaded: retry and the way back; 404 or 403 reads "not found". Never shows the published copy as the draft. */
export function EditorError({ notFound, onRetry }: { notFound: boolean; onRetry: () => void }) {
  const { t } = useTranslation("studio");
  return notFound ? (
    <div className={blank}>
      <SearchX aria-hidden strokeWidth={1.5} />
      <b className="text-[17px] font-semibold">{t("course.error.notFound")}</b>
      <Link to="/instructor/courses" className={btn("ghost", "md", "mt-1.5")}>{t("course.error.back")}</Link>
    </div>
  ) : (
    <div role="alert" className={blank}>
      <CloudOff aria-hidden strokeWidth={1.5} />
      <b className="text-[17px] font-semibold">{t("editor.error.title")}</b>
      <p className="m-0 max-w-[460px] text-[13.5px] font-normal leading-relaxed text-fg-muted">{t("editor.error.text")}</p>
      <span className="mt-1.5 flex flex-wrap justify-center gap-2">
        <button type="button" onClick={onRetry} className={btn("ghost")}><RefreshCw aria-hidden />{t("common.retry")}</button>
        <Link to="/instructor/courses" className={btn("plain")}>{t("course.error.back")}</Link>
      </span>
    </div>
  );
}

function Blank({ icon: Icon, title, text, children }: { icon: LucideIcon; title: string; text: string; children?: ReactNode }) {
  return (
    <div className={blank}>
      <Icon aria-hidden strokeWidth={1.5} />
      <b className="text-[17px] font-semibold">{title}</b>
      <p className="m-0 max-w-[460px] text-[13.5px] font-normal leading-relaxed text-fg-muted">{text}</p>
      {children}
    </div>
  );
}

/** Nothing selected (?nolesson) or a draft with no chapter (?empty). */
export function EditorNothing({ empty, locked, onAddChapter }: { empty: boolean; locked: boolean; onAddChapter: () => void }) {
  const { t } = useTranslation("studio");
  return empty ? (
    <Blank icon={Layers} title={t("editor.tree.emptyCentreTitle")} text={t("editor.tree.emptyCentreText")}>
      {locked ? null : <button type="button" onClick={onAddChapter} className={btn("primary", "md", "mt-1.5")}><Plus aria-hidden />{t("editor.tree.addFirstChapter")}</button>}
    </Blank>
  ) : (
    <Blank icon={ListTree} title={t("editor.tree.pickLesson")} text={t("editor.tree.pickLessonHint")} />
  );
}
