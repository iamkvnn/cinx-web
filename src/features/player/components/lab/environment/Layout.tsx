import type { LabEnvironmentAttemptSummary, LabEnvironmentView } from "@/shared/types/lab-environment";
import type { LabLessonProps } from "../props";
import type { Machine } from "./use-lab-environment";
import type { MachineFiles } from "./use-machine-files";
import { IdeLayout } from "./ide/IdeLayout";

interface Props extends LabLessonProps {
  view: LabEnvironmentView;
  machine: Machine;
  files: MachineFiles;
  history: LabEnvironmentAttemptSummary[];
  now: number;
}

/** The ENVIRONMENT lab's wide screen: the lab workspace (phase E, ui-spec of flow 2026-11-15-lab-e-tutor-loop). */
export function EnvLayout(props: Props) {
  return <IdeLayout {...props} />;
}
