import { useQuery } from "@tanstack/react-query";
import { AgentPage } from "@/features/assistant";
import { labKeys, loadLabLearnerView } from "../../lib/lab-data";

/**
 * CozX on a LAB lesson of any kind: the lab tutor (placement lab_player). When the instructor turned it off the page has
 * no assistant at all (BR-LAB-33). Reads the lab view the lesson itself loads, so it adds no request.
 */
export function LabAgentPage({ courseId, lessonId, pageName }: { courseId: string; lessonId: string; pageName: string }) {
  const view = useQuery({ queryKey: labKeys.view(lessonId), queryFn: () => loadLabLearnerView(lessonId), staleTime: 30_000, retry: false });
  const off = (view.data as { tutorEnabled?: boolean } | undefined)?.tutorEnabled === false;
  return <AgentPage placement="lab_player" pageName={pageName} context={{ courseId, lessonId }} off={off} />;
}
