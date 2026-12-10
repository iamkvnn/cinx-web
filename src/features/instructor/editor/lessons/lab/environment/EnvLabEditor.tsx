import { useEffect, useRef, useState } from "react";
import { RefreshCw, SquareCode, SquarePen } from "lucide-react";
import { useTranslation } from "react-i18next";
import { previewProposal } from "@/shared/config/preview";
import { btn } from "../../../../ui/classes";
import type { FlatLesson } from "../../../editor-model";
import { KIND_TINT } from "../../../ui/kind-tint";
import { Tip } from "../../../ui/Tip";
import { Section, TitleField } from "../../LessonBits";
import { PrerequisitesSection } from "../../PrerequisitesSection";
import { useLessonMeta } from "../../use-lesson-meta";
import { useFullscreen } from "../../../../ui/use-fullscreen";
import { useWorkspaceParam } from "../../../../ui/use-workspace-param";
import { useWide } from "../s3/model";
import { checkOf, issuesOf, releaseBlock, type Target } from "./model";
import { Overview } from "./Overview";
import { EnvWorkspace } from "./Workspace";
import { useLabEnvStudio } from "./use-lab-env-studio";
import "../s3/s3.css";
import "./environment.css";

/**
 * The Studio editor of an ENVIRONMENT lab: the lesson page's overview card and the "Soạn bài lab" workspace, with the
 * test machine docked beside the scripts ("Soạn bên máy thật").
 */
export function EnvLabEditor({ lesson }: { lesson: FlatLesson }) {
  const { t } = useTranslation("studio");
  const meta = useLessonMeta(lesson);
  const s = useLabEnvStudio(lesson.id);
  const wide = useWide();
  const param = useWorkspaceParam();
  const [fullscreen, toggleFullscreen] = useFullscreen();
  const [open, setOpenState] = useState<{ at: Target | null } | null>(() => (param.wanted ? { at: null } : null));
  const setOpen = (v: { at: Target | null } | null) => { setOpenState(v); param.sync(Boolean(v)); };
  const [releaseOpen, setReleaseOpen] = useState(false);

  const issues = issuesOf(s, t);
  const check = checkOf(s, issues, t);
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
      setOpenState({ at: previewProposal("se-setup") ? { kind: "setup" } : previewProposal("se-settings") ? { kind: "settings" } : previewProposal("se-statement") ? { kind: "statement" } : null });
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
            note={<span className="max-sm:hidden">{t("editor.labEnv.page.note")}</span>}
            info={t("editor.labEnv.page.info")}
            actions={
              <Tip label={t("editor.labEnv.page.openTip")}>
                <button type="button" onClick={() => setOpen({ at: null })} className={btn("primary", "sm")}><SquarePen aria-hidden />{t("editor.lab.page.open")}</button>
              </Tip>
            }
          >
            <TitleField value={meta.title} onChange={meta.setTitle} invalid={!meta.valid} />
            <Overview s={s} check={check} issues={issues} ready={ready} block={block} releaseOpen={releaseOpen && !open} onReleaseOpen={setReleaseOpen} onJump={(at) => setOpen({ at })} />
          </Section>
          {open ? (
            <EnvWorkspace
              s={s}
              lessonTitle={meta.title}
              wide={wide}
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
