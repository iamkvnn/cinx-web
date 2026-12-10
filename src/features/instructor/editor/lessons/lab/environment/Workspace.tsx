import type { ShellProps } from "./Shell";
import type { Issue, Target } from "./model";
import { WorkspaceE } from "./WorkspaceE";

type Props = Omit<ShellProps, "onJump" | "onAddTask" | "onPanel" | "panelLabel" | "children" | "lead" | "initialFocus" | "machineButton" | "summary"> & { issues: Issue[]; initial: Target | null };

/** The ENVIRONMENT lab's workspace (phase E, ui-spec of flow 2026-11-15-lab-e-tutor-loop): Đề bài · Môi trường · Tệp · Nhiệm vụ. */
export function EnvWorkspace(props: Props) {
  return <WorkspaceE {...props} />;
}
