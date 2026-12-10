import type { QueryClient } from "@tanstack/react-query";
import { LabApi } from "@/shared/api/endpoints/lab-api";
import { toApiError } from "@/shared/api/errors";
import type { CodeLanguage } from "@/shared/ui/CodeEditor";
import type { LabRuntimeId, LabView } from "@/shared/types/lab";
import type { LabLearnerView } from "@/shared/types/lab-project";

export const labKeys = {
  view: (lessonId: string) => ["lab", lessonId] as const,
  attempts: (lessonId: string) => ["lab", lessonId, "attempts"] as const,
  attempt: (attemptId: string) => ["lab-attempt", attemptId] as const,
};

export const loadLabView = async (lessonId: string) => (await LabApi.get(lessonId)).data as LabView;

/** The same endpoint read as either kind: the lab entry decides on `kind`. */
export const loadLabLearnerView = async (lessonId: string) => (await LabApi.get(lessonId)).data as LabLearnerView;

/** The released lab, or null while it has no released version (404). Fills the cache the lab screen reads. */
export async function fetchLabView(qc: QueryClient, lessonId: string): Promise<LabView | null> {
  try {
    return await qc.fetchQuery({ queryKey: labKeys.view(lessonId), queryFn: () => loadLabView(lessonId), staleTime: 0 });
  } catch (error) {
    if (toApiError(error)?.status === 404) return null;
    throw error;
  }
}

/** The editor's language for a runtime. */
export function languageOf(runtimeId: LabRuntimeId): CodeLanguage {
  switch (runtimeId) {
    case "python-3.12": return "python";
    case "node-22-js": return "javascript";
    case "node-22-ts": return "typescript";
    case "java-21": return "java";
    case "cpp-gcc14": return "cpp";
    case "postgres-16": return "sql";
  }
}
