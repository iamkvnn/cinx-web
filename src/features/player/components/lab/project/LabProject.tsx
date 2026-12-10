import { useEffect, useRef, useState } from "react";
import type { LabProjectView } from "@/shared/types/lab-project";
import type { LabLessonProps } from "../props";
import { ProjectPhone } from "./ProjectPhone";
import { useLabProjectData, useProjectSession } from "./use-lab-project";
import { Workbench } from "./c/Workbench";
import "../a/lab-a.css";
import "./project.css";

/**
 * The PROJECT lab screen: phase A's look with a multi-file project (`ui-spec.md` of flow lab-c-project). Wide screens write
 * code in the workbench; below `lg` it reads.
 */
export function LabProject(props: LabLessonProps & { view: LabProjectView }) {
  const { view, wide, slim, setSlim, onPassed } = props;
  const data = useLabProjectData(view);
  const session = useProjectSession(view, onPassed);
  const [now] = useState(() => Date.now());
  const history = data.attempts.data ?? [];

  // the workbench wants the room: fold the outline once when the lab opens (never unfold it)
  const folded = useRef(false);
  useEffect(() => {
    if (folded.current || !wide) return;
    folded.current = true;
    if (!slim) setSlim(true);
  }, [wide, slim, setSlim]);

  if (!wide) return <ProjectPhone view={view} history={history} lesson={props.lesson} chapterSize={props.chapterSize} now={now} />;
  return <Workbench {...props} session={session} history={history} now={now} />;
}
