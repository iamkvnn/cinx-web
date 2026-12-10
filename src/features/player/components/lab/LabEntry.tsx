import { useQuery } from "@tanstack/react-query";
import { isEnvironmentView } from "@/shared/types/lab-environment";
import { isProjectView } from "@/shared/types/lab-project";
import { labKeys, loadLabLearnerView } from "../../lib/lab-data";
import { LabA, LabSkeleton } from "./LabA";
import { LabEnvironment } from "./environment/LabEnvironment";
import { LabProject } from "./project/LabProject";
import type { LabLessonProps } from "./props";

/**
 * A LAB lesson: the released view decides the screen by its `kind`. A PROJECT lab gets the workbench, an ENVIRONMENT lab the machine screen, everything else
 * (a missing `kind` is a CODE lab) phase A's screen, which also words a lab that is not released or does not load.
 */
export function LabEntry(props: LabLessonProps) {
  const { lessonId, wide } = props;
  const view = useQuery({ queryKey: labKeys.view(lessonId), queryFn: () => loadLabLearnerView(lessonId), staleTime: 30_000, retry: false });
  if (view.isPending) return <LabSkeleton wide={wide} />;
  if (view.data && isProjectView(view.data)) return <LabProject {...props} view={view.data} />;
  if (view.data && isEnvironmentView(view.data)) return <LabEnvironment {...props} view={view.data} />;
  return <LabA {...props} />;
}
