import { apiClient } from "@/shared/api/client";
import { toApiError } from "@/shared/api/errors";
import { idempotencyHeaders } from "@/shared/api/idempotency";
import type { ApiResponse } from "@/shared/types/shared";
import type { LabProjectAttempt, LabProjectAttemptSummary, LabProjectView } from "@/shared/types/lab-project";
import type { LabEnvironmentAttempt, LabEnvironmentAttemptSummary, LabEnvironmentAuthoring, LabEnvironmentCatalog, LabEnvironmentDraft, LabEnvironmentId, LabEnvironmentValidation, LabEnvironmentView, LabSession, LabSessionTicket } from "@/shared/types/lab-environment";
import type { LabProjectAuthoring, LabProjectDraft, LabProjectValidation, LabStack, LabStackId } from "@/shared/types/lab-project";
import type { LabAiDraft, LabAttempt, LabAttemptSummary, LabAuthoring, LabDraft, LabMode, LabRelease, LabRuntime, LabRuntimeId, LabTemplate, LabValidation, LabView } from "@/shared/types/lab";

const BASE = "/api/v1/assessments";

/** LAB lessons for learners (learning's `LabController`). */
export const LabApi = {
  /** 404 while the lab has no released version. */
  get(lessonId: string): Promise<ApiResponse<LabView>> {
    return apiClient.get(`${BASE}/labs/${lessonId}`);
  },
  saveWorkspace(lessonId: string, runtimeId: LabRuntimeId, source: string): Promise<ApiResponse<null>> {
    return apiClient.put(`${BASE}/labs/${lessonId}/workspace`, { runtimeId, source });
  },
  run(lessonId: string, body: { runtimeId: LabRuntimeId; source: string; customInput?: string }): Promise<ApiResponse<LabAttempt>> {
    return apiClient.post(`${BASE}/labs/${lessonId}/runs`, body);
  },
  submit(lessonId: string, body: { runtimeId: LabRuntimeId; source: string }, idempotencyKey: string): Promise<ApiResponse<LabAttempt>> {
    return apiClient.post(`${BASE}/labs/${lessonId}/submissions`, body, { headers: idempotencyHeaders(idempotencyKey) });
  },
  attempt(attemptId: string): Promise<ApiResponse<LabAttempt>> {
    return apiClient.get(`${BASE}/lab-attempts/${attemptId}`);
  },
  attempts(lessonId: string): Promise<ApiResponse<LabAttemptSummary[]>> {
    return apiClient.get(`${BASE}/labs/${lessonId}/attempts`);
  },
};

const COURSES = "/api/v1/courses";
const ASSISTANT = "/api/v1/assistant";

/** What a save sends: the draft without what the server stamps on it. */
export type LabContent = Omit<LabDraft, "contentHash" | "updatedAt">;

// the server's null name and expected output are "" in the web's copy (unnamed, not filled yet)
type WireDraft = Omit<LabDraft, "cases"> & { cases: (Omit<LabDraft["cases"][number], "name" | "expected"> & { name: string | null; expected: string | null })[] };
type WireAuthoring = Omit<LabAuthoring, "draft"> & { draft: WireDraft };

const fromWire = (d: WireDraft): LabDraft => ({ ...d, cases: d.cases.map((c) => ({ ...c, name: c.name ?? "", expected: c.expected ?? "" })) });
const authoringFrom = (a: WireAuthoring): LabAuthoring => ({ ...a, draft: fromWire(a.draft) });

/** `expected` is read by the server only for a locked test; a blank name is no name. */
const toWire = (d: LabContent) => ({
  mode: d.mode,
  signature: d.signature,
  statement: d.statement,
  estimatedMinutes: d.estimatedMinutes,
  passScore: d.passScore,
  timeLimitMs: d.timeLimitMs,
  memoryLimitMb: d.memoryLimitMb,
  comparator: d.comparator,
  maxSubmissions: d.maxSubmissions,
  referenceRuntimeId: d.referenceRuntimeId ?? null,
  languages: d.languages.map((l) => ({ runtimeId: l.runtimeId, starterCode: l.starterCode, starterEdited: Boolean(l.starterEdited), solutionCode: l.solutionCode })),
  cases: d.cases.map((c) => ({ id: c.id, name: c.name.trim() || null, input: c.input, expected: c.expectedLocked ? c.expected : null, visible: c.visible, weight: c.weight, expectedLocked: Boolean(c.expectedLocked) })),
  hints: d.hints,
});

const mapped = <T, U>(res: ApiResponse<T>, fn: (data: T) => U): ApiResponse<U> => ({ ...res, data: res.data === undefined || res.data === null ? undefined : fn(res.data) });

/** LAB lessons in the Studio (learning's `LabLessonController`); the CozX draft is the assistant's. */
export const LabAuthoringApi = {
  runtimes(): Promise<ApiResponse<LabRuntime[]>> {
    return apiClient.get(`${COURSES}/lab-runtimes`);
  },
  /** The templates cinx ships, for the gallery under the kind choice. */
  templates(): Promise<ApiResponse<LabTemplate[]>> {
    return apiClient.get(`${COURSES}/lab-templates`);
  },
  /** Starts the lesson's lab from a template (409 when it has one); the draft is filled, nothing is released. */
  fromTemplate(courseId: string, lessonId: string, templateId: string): Promise<ApiResponse<unknown>> {
    return apiClient.post(`${COURSES}/${courseId}/lessons/${lessonId}/lab/from-template/${templateId}`, {});
  },
  /** The draft as a YAML package (`<lesson>.lab.yaml`). */
  exportPackage(courseId: string, lessonId: string): Promise<string> {
    return apiClient.get(`${COURSES}/${courseId}/lessons/${lessonId}/lab/export`, { headers: { Accept: "application/yaml" }, responseType: "text" });
  },
  /** dryRun: what the package holds, nothing saved; otherwise the draft is replaced (400 VALIDATION_FAILED or LAB_PACKAGE_KIND). */
  importPackage<T>(courseId: string, lessonId: string, yaml: string, dryRun: boolean): Promise<ApiResponse<T>> {
    return apiClient.post(`${COURSES}/${courseId}/lessons/${lessonId}/lab/import`, yaml, { params: { dryRun }, headers: { "Content-Type": "application/yaml" } });
  },
  /** Which kind of lab a lesson has: null before it exists (404), so the author can be asked Code or Project. */
  async kind(courseId: string, lessonId: string): Promise<"CODE" | "PROJECT" | "ENVIRONMENT" | null> {
    try {
      const res = await apiClient.get<ApiResponse<{ draft: { kind?: "CODE" | "PROJECT" | "ENVIRONMENT" } }>>(`${COURSES}/${courseId}/lessons/${lessonId}/lab`);
      return res.data?.draft.kind ?? "CODE";
    } catch (error) {
      if (toApiError(error)?.status === 404) return null;
      throw error;
    }
  },
  /** 404 before the lab exists. */
  async get(courseId: string, lessonId: string): Promise<ApiResponse<LabAuthoring>> {
    return mapped(await apiClient.get<ApiResponse<WireAuthoring>>(`${COURSES}/${courseId}/lessons/${lessonId}/lab`), authoringFrom);
  },
  /** An empty draft; 409 when the lab already exists. */
  async create(courseId: string, lessonId: string, mode?: LabMode): Promise<ApiResponse<LabAuthoring>> {
    return mapped(await apiClient.post<ApiResponse<WireAuthoring>>(`${COURSES}/${courseId}/lessons/${lessonId}/lab`, mode ? { mode } : {}), authoringFrom);
  },
  /** Saves the whole draft; with `check` the server also fills expected outputs and starters and starts the check. */
  async save(courseId: string, lessonId: string, content: LabContent, check = true): Promise<ApiResponse<LabAuthoring>> {
    return mapped(await apiClient.put<ApiResponse<WireAuthoring>>(`${COURSES}/${courseId}/lessons/${lessonId}/lab`, toWire(content), { params: { check } }), authoringFrom);
  },
  /** The latest check, or null before the first. */
  validation(courseId: string, lessonId: string): Promise<ApiResponse<LabValidation | null>> {
    return apiClient.get(`${COURSES}/${courseId}/lessons/${lessonId}/lab/validation`);
  },
  releases(courseId: string, lessonId: string): Promise<ApiResponse<LabRelease[]>> {
    return apiClient.get(`${COURSES}/${courseId}/lessons/${lessonId}/lab/releases`);
  },
  /** 409 EDIT_CONFLICT when the draft changed since `contentHash`, 409 LAB_CHECK_NOT_PASSED when its check did not pass. */
  release(courseId: string, lessonId: string, body: { contentHash: string }): Promise<ApiResponse<LabRelease>> {
    return apiClient.post(`${COURSES}/${courseId}/lessons/${lessonId}/lab/releases`, body);
  },
  /** CozX's proposal: 202 with the draft, then poll it. The assistant answers with the bare body (no `ApiResponse`). */
  aiDraft(body: { courseId: string; lessonId: string; prompt: string; runtimeId: LabRuntimeId; mode?: LabMode }): Promise<LabAiDraft> {
    return apiClient.post(`${ASSISTANT}/lab-drafts`, body);
  },
  aiDraftJob(draftId: string): Promise<LabAiDraft> {
    return apiClient.get(`${ASSISTANT}/lab-drafts/${draftId}`);
  },
};

/** PROJECT labs for learners: the same routes as `LabApi`, with `files` (path → content) in place of one source. */
export const LabProjectApi = {
  get(lessonId: string): Promise<ApiResponse<LabProjectView>> {
    return apiClient.get(`${BASE}/labs/${lessonId}`);
  },
  saveWorkspace(lessonId: string, files: Record<string, string>): Promise<ApiResponse<null>> {
    return apiClient.put(`${BASE}/labs/${lessonId}/workspace`, { files });
  },
  run(lessonId: string, files: Record<string, string>): Promise<ApiResponse<LabProjectAttempt>> {
    return apiClient.post(`${BASE}/labs/${lessonId}/runs`, { files });
  },
  submit(lessonId: string, files: Record<string, string>, idempotencyKey: string): Promise<ApiResponse<LabProjectAttempt>> {
    return apiClient.post(`${BASE}/labs/${lessonId}/submissions`, { files }, { headers: idempotencyHeaders(idempotencyKey) });
  },
  attempt(attemptId: string): Promise<ApiResponse<LabProjectAttempt>> {
    return apiClient.get(`${BASE}/lab-attempts/${attemptId}`);
  },
  attempts(lessonId: string): Promise<ApiResponse<LabProjectAttemptSummary[]>> {
    return apiClient.get(`${BASE}/labs/${lessonId}/attempts`);
  },
};

/** What a save of a project draft sends: the draft without its hash. */
export type LabProjectContent = Omit<LabProjectDraft, "draftHash">;

/** PROJECT labs in the Studio: the same `…/lab` endpoints as `LabAuthoringApi`, with the project shapes (flow 2026-11-15-lab-c-project). */
export const LabProjectAuthoringApi = {
  /** The eight stacks with the tree each starts from. */
  stacks(): Promise<ApiResponse<LabStack[]>> {
    return apiClient.get(`${COURSES}/lab-stacks`);
  },
  get(courseId: string, lessonId: string): Promise<ApiResponse<LabProjectAuthoring>> {
    return apiClient.get(`${COURSES}/${courseId}/lessons/${lessonId}/lab`);
  },
  /** Creates the lab from a stack: the server seeds the stack's template tree and starts the first check. */
  create(courseId: string, lessonId: string, body: { kind: "PROJECT"; stackId: LabStackId }): Promise<ApiResponse<LabProjectAuthoring>> {
    return apiClient.post(`${COURSES}/${courseId}/lessons/${lessonId}/lab`, body);
  },
  /**
   * Saves the whole draft; with `check` the server also derives the starters and starts the check. `expectedHash` is
   * the `draftHash` the author's copy was based on, sent as `If-Match`: the server answers 409 EDIT_CONFLICT if the draft moved.
   */
  save(courseId: string, lessonId: string, content: LabProjectContent, check = true, expectedHash?: string): Promise<ApiResponse<LabProjectAuthoring>> {
    return apiClient.put(`${COURSES}/${courseId}/lessons/${lessonId}/lab`, content, { params: { check }, ...(expectedHash ? { headers: { "If-Match": expectedHash } } : {}) });
  },
  validation(courseId: string, lessonId: string): Promise<ApiResponse<LabProjectValidation | null>> {
    return apiClient.get(`${COURSES}/${courseId}/lessons/${lessonId}/lab/validation`);
  },
  release(courseId: string, lessonId: string, body: { contentHash: string }): Promise<ApiResponse<LabRelease>> {
    return apiClient.post(`${COURSES}/${courseId}/lessons/${lessonId}/lab/releases`, body);
  },
  releases(courseId: string, lessonId: string): Promise<ApiResponse<LabRelease[]>> {
    return apiClient.get(`${COURSES}/${courseId}/lessons/${lessonId}/lab/releases`);
  },
};

/** ENVIRONMENT labs for learners: a machine session, its socket ticket, and a submission that grades the live machine (flow 2026-11-15-lab-d-environment). */
export const LabEnvironmentApi = {
  get(lessonId: string): Promise<ApiResponse<LabEnvironmentView>> {
    return apiClient.get(`${BASE}/labs/${lessonId}`);
  },
  /** Starts a machine, or queues the learner when the system is full; a second call returns the live session (another lab's live session ends REPLACED); 400 QUOTA_EXCEEDED when no minutes are left. */
  startSession(lessonId: string): Promise<ApiResponse<LabSession>> {
    return apiClient.post(`${BASE}/labs/${lessonId}/sessions`, {});
  },
  session(sessionId: string): Promise<ApiResponse<LabSession>> {
    return apiClient.get(`${BASE}/lab-sessions/${sessionId}`);
  },
  /** Ends the machine now and charges the minutes used; also leaves the queue. */
  endSession(sessionId: string): Promise<ApiResponse<LabSession>> {
    return apiClient.delete(`${BASE}/lab-sessions/${sessionId}`);
  },
  /** A one-time ticket (60 s) for the terminal socket, and the preview's own-origin URL; 400 unless the session is READY. */
  ticket(sessionId: string): Promise<ApiResponse<LabSessionTicket>> {
    return apiClient.post(`${BASE}/lab-sessions/${sessionId}/ticket`, {});
  },
  /** A one-time ticket (60 s) for the work dir as .tar.gz (≤ 50 MB); 400 unless the session is READY. */
  archiveTicket(sessionId: string): Promise<ApiResponse<{ archiveUrl: string; expiresAt: string }>> {
    return apiClient.post(`${BASE}/lab-sessions/${sessionId}/archive-ticket`, {});
  },
  /** Grades the live machine; 409 LAB_SESSION_GONE when the session is not READY (the screen then shows it ended). */
  submit(lessonId: string, sessionId: string, idempotencyKey: string): Promise<ApiResponse<LabEnvironmentAttempt>> {
    return apiClient.post(`${BASE}/labs/${lessonId}/submissions`, { sessionId }, { headers: idempotencyHeaders(idempotencyKey) });
  },
  attempt(attemptId: string): Promise<ApiResponse<LabEnvironmentAttempt>> {
    return apiClient.get(`${BASE}/lab-attempts/${attemptId}`);
  },
  attempts(lessonId: string): Promise<ApiResponse<LabEnvironmentAttemptSummary[]>> {
    return apiClient.get(`${BASE}/labs/${lessonId}/attempts`);
  },
};

/** What a save of an environment draft sends: the draft without its hash. */
export type LabEnvironmentContent = Omit<LabEnvironmentDraft, "draftHash">;

/** ENVIRONMENT labs in the Studio: the same `…/lab` endpoints with the environment shapes, plus the check and the test machine (flow 2026-11-15-lab-d-environment). */
export const LabEnvironmentAuthoringApi = {
  /** The five base images and the recipe catalog with its limits. */
  catalog(): Promise<ApiResponse<LabEnvironmentCatalog>> {
    return apiClient.get(`${COURSES}/lab-environments`);
  },
  get(courseId: string, lessonId: string): Promise<ApiResponse<LabEnvironmentAuthoring>> {
    return apiClient.get(`${COURSES}/${courseId}/lessons/${lessonId}/lab`);
  },
  /** Creates the lab on an image; the first task and a starter setup script come with it. */
  create(courseId: string, lessonId: string, body: { kind: "ENVIRONMENT"; imageId: LabEnvironmentId }): Promise<ApiResponse<LabEnvironmentAuthoring>> {
    return apiClient.post(`${COURSES}/${courseId}/lessons/${lessonId}/lab`, body);
  },
  /** Saves the whole draft and never starts a check; `expectedHash` goes as `If-Match` (409 EDIT_CONFLICT when the draft moved). */
  save(courseId: string, lessonId: string, content: LabEnvironmentContent, expectedHash?: string): Promise<ApiResponse<LabEnvironmentAuthoring>> {
    return apiClient.put(`${COURSES}/${courseId}/lessons/${lessonId}/lab`, content, { ...(expectedHash ? { headers: { "If-Match": expectedHash } } : {}) });
  },
  /** The latest check of any content, null before the first; polled while it runs. */
  validation(courseId: string, lessonId: string): Promise<ApiResponse<LabEnvironmentValidation | null>> {
    return apiClient.get(`${COURSES}/${courseId}/lessons/${lessonId}/lab/validation`);
  },
  /** "Kiểm tra": starts the check of the saved draft `contentHash` on a throwaway machine (409 EDIT_CONFLICT when it moved). */
  startCheck(courseId: string, lessonId: string, body: { contentHash: string }): Promise<ApiResponse<LabEnvironmentValidation>> {
    return apiClient.post(`${COURSES}/${courseId}/lessons/${lessonId}/lab/checks`, body);
  },
  release(courseId: string, lessonId: string, body: { contentHash: string }): Promise<ApiResponse<LabRelease>> {
    return apiClient.post(`${COURSES}/${courseId}/lessons/${lessonId}/lab/releases`, body);
  },
  releases(courseId: string, lessonId: string): Promise<ApiResponse<LabRelease[]>> {
    return apiClient.get(`${COURSES}/${courseId}/lessons/${lessonId}/lab/releases`);
  },
  /** "Mở máy thử": the instructor's machine on the saved draft, not metered; the one already open on this draft is returned, any other live session of the instructor ends REPLACED. */
  openMachine(courseId: string, lessonId: string): Promise<ApiResponse<LabSession>> {
    return apiClient.post(`${COURSES}/${courseId}/lessons/${lessonId}/lab/sessions`, {});
  },
  machine(sessionId: string): Promise<ApiResponse<LabSession>> {
    return apiClient.get(`${BASE}/lab-sessions/${sessionId}`);
  },
  closeMachine(sessionId: string): Promise<ApiResponse<LabSession>> {
    return apiClient.delete(`${BASE}/lab-sessions/${sessionId}`);
  },
  /** The socket ticket of the test machine; its socket also takes `exec` frames. */
  ticket(sessionId: string): Promise<ApiResponse<LabSessionTicket>> {
    return apiClient.post(`${BASE}/lab-sessions/${sessionId}/ticket`, {});
  },
};
