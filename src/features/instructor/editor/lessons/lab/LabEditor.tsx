import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw, SquareCode, SquarePen } from "lucide-react";
import { useTranslation } from "react-i18next";
import { previewProposal } from "@/shared/config/preview";
import { btn } from "../../../ui/classes";
import type { FlatLesson } from "../../editor-model";
import { KIND_TINT } from "../../ui/kind-tint";
import { Tip } from "../../ui/Tip";
import { Section, TitleField } from "../LessonBits";
import { PrerequisitesSection } from "../PrerequisitesSection";
import { useLessonMeta } from "../use-lesson-meta";
import { useFullscreen } from "../../../ui/use-fullscreen";
import { useWorkspaceParam } from "../../../ui/use-workspace-param";
import { useEditor } from "../../editor-context";
import { LabAuthoringApi } from "@/shared/api/endpoints/lab-api";
import { LabKindStart } from "./LabKindStart";
import { labKindKey } from "./lab-model";
import { checkOf, isBlank, issuesOf, releaseBlock, useSaved, useWide, type Target } from "./s3/model";
import { Overview } from "./s3/Overview";
import { Workspace } from "./s3/Workspace";
import { EnvLabEditor } from "./environment/EnvLabEditor";
import { ProjectLabEditor } from "./project/ProjectLabEditor";
import { useLabStudio } from "./use-lab-studio";
import { useLabReload } from "./cozx/reload";
import "./s3/s3.css";

/**
 * The Studio lab editor, solution first: statement, reference solution and test-case inputs on one screen. Every save fills the expected outputs, derives the starters and checks the lab; the check is one chip and
 * release is one button.
 */
export function LabEditor({ lesson }: { lesson: FlatLesson }) {
  const { rev, leaving, bump } = useLabReload();
  const { wanted } = useWorkspaceParam();
  useEffect(() => {
    if (leaving && !wanted) bump();
  }, [leaving, wanted, bump]);
  return <LabOfKind key={rev} lesson={lesson} />;
}

function LabOfKind({ lesson }: { lesson: FlatLesson }) {
  const { t } = useTranslation("studio");
  const { courseId, locked } = useEditor();
  // a lab's kind decides the editor; a lesson without a lab yet asks first
  const kind = useQuery({ queryKey: labKindKey(courseId, lesson.id), queryFn: () => LabAuthoringApi.kind(courseId, lesson.id), staleTime: 30_000, retry: false });
  const [chosen, setChosen] = useState<"CODE" | null>(null);
  if (kind.isPending) return <span aria-busy aria-label={t("editor.lab.page.loading")} className="skeleton block h-56 rounded-md" />;
  if (kind.isError) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-2.5 rounded-md border border-line bg-surface px-4 py-3 text-sm text-fg-muted">
        {t("editor.lab.page.loadError")}
        <button type="button" onClick={() => void kind.refetch()} className={btn("ghost", "sm")}><RefreshCw aria-hidden />{t("editor.lab.common.retry")}</button>
      </div>
    );
  }
  const which = kind.data ?? chosen;
  if (which === "PROJECT") return <ProjectLabEditor lesson={lesson} />;
  if (which === "ENVIRONMENT") return <EnvLabEditor lesson={lesson} />;
  if (which === "CODE") return <CodeLabEditor lesson={lesson} />;
  return <LabKindStart lesson={lesson} locked={locked} onCode={() => setChosen("CODE")} />;
}

function CodeLabEditor({ lesson }: { lesson: FlatLesson }) {
  const { t } = useTranslation("studio");
  const meta = useLessonMeta(lesson);
  const s = useLabStudio(lesson.id);
  const wide = useWide();
  const saved = useSaved(s);
  const param = useWorkspaceParam();
  const [fullscreen, toggleFullscreen] = useFullscreen();
  const [open, setOpenState] = useState<{ at: Target | null } | null>(() => (param.wanted ? { at: null } : null));
  const setOpen = (v: { at: Target | null } | null) => { setOpenState(v); param.sync(Boolean(v)); };
  const [releaseOpen, setReleaseOpen] = useState(false);

  const issues = issuesOf(s, t);
  const blank = s.content ? isBlank(s.content) : false;
  const check = blank && !saved.pending && s.saveState !== "saving" ? { kind: "none" as const, text: t("editor.lab.check.blank") } : checkOf(s, saved.pending, issues, t);
  const ready = s.canRelease && check.kind === "passed";
  const block = releaseBlock(s, check.kind, issues, t);

  // a release that landed closes its panel (render-time adjustment, no effect)
  const [liveSeen, setLiveSeen] = useState(s.live?.version ?? 0);
  if ((s.live?.version ?? 0) !== liveSeen) {
    setLiveSeen(s.live?.version ?? 0);
    setReleaseOpen(false);
  }

  // dev preview frames named "open-lab" arrive in the workspace
  const opened = useRef(false);
  const loaded = Boolean(s.content);
  useEffect(() => {
    if (opened.current || !loaded || !previewProposal("open-lab")) return;
    const id = requestAnimationFrame(() => {
      opened.current = true;
      setOpenState({ at: null });
    });
    return () => cancelAnimationFrame(id);
  }, [loaded]);

  return (
    <div>
      {s.data.isPending ? <span aria-busy aria-label={t("editor.lab.page.loading")} className="skeleton block h-56 rounded-md" /> : null}
      {s.data.isError ? (
        <div role="alert" className="flex flex-wrap items-center gap-2.5 rounded-md border border-line bg-surface px-4 py-3 text-sm text-fg-muted">
          {t("editor.lab.page.loadError")}
          <button type="button" onClick={() => void s.data.refetch()} className={btn("ghost", "sm")}><RefreshCw aria-hidden />{t("editor.lab.common.retry")}</button>
        </div>
      ) : null}
      {s.content ? (
        <>
          <Section
            icon={SquareCode}
            tone={KIND_TINT.LAB}
            title={t("editor.lab.page.title")}
            note={<span className="max-sm:hidden">{t("editor.lab.page.note")}</span>}
            info={t("editor.lab.page.info")}
            actions={
              <Tip label={t("editor.lab.page.openTip")}>
                <button type="button" onClick={() => setOpen({ at: null })} className={btn("primary", "sm")}><SquarePen aria-hidden />{t("editor.lab.page.open")}</button>
              </Tip>
            }
          >
            <TitleField value={meta.title} onChange={meta.setTitle} invalid={!meta.valid} />
            <Overview
              s={s}
              check={check}
              issues={issues}
              ready={ready}
              block={block}
              releaseOpen={releaseOpen && !open}
              onReleaseOpen={setReleaseOpen}
              onJump={(at) => setOpen({ at })}
            />
          </Section>
          {open ? (
            <Workspace
              s={s}
              lessonTitle={meta.title}
              wide={wide}
              saved={saved}
              check={check}
              issues={issues}
              ready={ready}
              block={block}
              releaseOpen={releaseOpen}
              onReleaseOpen={setReleaseOpen}
              fullscreen={fullscreen}
              onFullscreen={toggleFullscreen}
              initial={open.at}
              onClose={() => setOpen(null)}
            />
          ) : null}
        </>
      ) : null}
      <PrerequisitesSection lesson={lesson} />
    </div>
  );
}
