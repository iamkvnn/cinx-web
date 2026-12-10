import { apiClient } from "@/shared/api/client";
import type { ApiResponse } from "@/shared/types";

/** The instructor's own recorded voice for AI video narration (UC-AIC-07): one per instructor, recorded in the browser. */
const base = "/api/v1/learning/instructor/voice";

export type InstructorVoiceStatus = "NONE" | "PROCESSING" | "READY" | "FAILED";

export interface InstructorVoice {
  /** false unless the instructor can edit a course whose owner is on the Studio plan (BR-AIC-25) */
  allowed: boolean;
  status: InstructorVoiceStatus;
  /** the sentence to read aloud first, with the instructor's name */
  consentText: string;
  /** a sample read in the cloned voice, once READY */
  previewUrl: string | null;
  error: string | null;
  updatedAt: string | null;
}

export interface VoiceUploadUrl {
  uploadUrl: string;
  fileKey: string;
}

export const InstructorVoiceApi = {
  async get(options?: { signal?: AbortSignal }): Promise<ApiResponse<InstructorVoice>> {
    return apiClient.get(base, { signal: options?.signal });
  },
  /** A presigned PUT for the WAV recording. */
  async uploadUrl(contentType: "audio/wav" = "audio/wav"): Promise<ApiResponse<VoiceUploadUrl>> {
    return apiClient.post(`${base}/upload-url`, { contentType });
  },
  /** Registers the uploaded recording; recording again replaces the old voice. The voice is PROCESSING until it is ready. */
  async save(body: { fileKey: string; durationSeconds: number }): Promise<ApiResponse<InstructorVoice>> {
    return apiClient.put(base, body);
  },
  /** 204; the recording is deleted at once (BR-AIC-24). */
  async remove(): Promise<void> {
    await apiClient.delete(base);
  },
};
