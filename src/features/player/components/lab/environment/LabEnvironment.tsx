import { useEffect, useRef, useState } from "react";
import type { LabEnvironmentView } from "@/shared/types/lab-environment";
import type { LabLessonProps } from "../props";
import { EnvLayout } from "./Layout";
import { EnvPhone } from "./EnvPhone";
import { useEnvironmentData, useMachine, type Machine } from "./use-lab-environment";
import { useMachineFiles } from "./use-machine-files";
import "../a/lab-a.css";
import "../project/project.css";
import "./environment.css";

/**
 * The ENVIRONMENT lab screen: a private machine with a terminal, a file editor and a web preview, tasks in any order,
 * graded on submit. Wide screens work in the machine; below `lg` it reads.
 */
export function LabEnvironment(props: LabLessonProps & { view: LabEnvironmentView }) {
  const { view, wide, slim, setSlim, onPassed } = props;
  const data = useEnvironmentData(view);
  const machine = useMachine(view, onPassed);
  const [now] = useState(() => Date.now());
  const history = data.attempts.data ?? [];

  // the machine wants the room: fold the outline once when the lab opens (never unfold it)
  const folded = useRef(false);
  useEffect(() => {
    if (folded.current || !wide) return;
    folded.current = true;
    if (!slim) setSlim(true);
  }, [wide, slim, setSlim]);

  if (!wide) return <EnvPhone view={view} history={history} lesson={props.lesson} chapterSize={props.chapterSize} now={now} />;
  // a new session is a new machine: its files and tabs start over
  return <Loaded key={machine.session?.id ?? "none"} {...props} machine={machine} history={history} now={now} />;
}

type LoadedProps = LabLessonProps & {
  view: LabEnvironmentView;
  machine: Machine;
  history: ReturnType<typeof useEnvironmentData>["attempts"]["data"] & object;
  now: number;
};

function Loaded(props: LoadedProps) {
  const files = useMachineFiles(props.machine.link, props.view.workDir, props.view.sudo);
  return <EnvLayout {...props} files={files} />;
}
