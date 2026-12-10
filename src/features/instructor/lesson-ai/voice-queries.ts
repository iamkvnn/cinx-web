import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { InstructorVoiceApi, type InstructorVoice } from "@/shared/api/endpoints/instructor-voice-api";
import { isPreviewFrame } from "@/shared/config/preview";

export const voiceKey = ["instructor-voice"] as const;

const VOICE_POLL_MS = 3000;

/** The signed-in instructor's own voice, read again every 3 s while it is being made. */
export function useInstructorVoice(enabled = true) {
  return useQuery({
    queryKey: voiceKey,
    queryFn: async ({ signal }): Promise<InstructorVoice> => {
      const body = (await InstructorVoiceApi.get({ signal })).data;
      if (!body) throw new Error("Empty voice response");
      return body;
    },
    refetchInterval: (query) => (query.state.data?.status === "PROCESSING" ? VOICE_POLL_MS : false),
    enabled,
    staleTime: 0,
    retry: false,
  });
}

/** PUT to the presigned URL with the content type it was signed for and nothing else: a private recording gets no public ACL. */
async function putRecording(uploadUrl: string, wav: Blob) {
  if (import.meta.env.DEV && isPreviewFrame()) return;
  const response = await fetch(uploadUrl, { method: "PUT", body: wav, headers: { "Content-Type": "audio/wav" } });
  if (!response.ok) throw new Error(`Voice upload failed with status ${response.status}`);
}

export function useVoiceActions() {
  const queryClient = useQueryClient();
  return {
    /** Sends the WAV, then registers it; the answer is the voice, PROCESSING. */
    save: useMutation({
      mutationFn: async ({ wav, seconds }: { wav: Blob; seconds: number }) => {
        const signed = (await InstructorVoiceApi.uploadUrl("audio/wav")).data;
        if (!signed?.uploadUrl || !signed.fileKey) throw new Error("No upload URL");
        await putRecording(signed.uploadUrl, wav);
        const saved = (await InstructorVoiceApi.save({ fileKey: signed.fileKey, durationSeconds: Math.round(seconds) })).data;
        if (!saved) throw new Error("Empty voice response");
        return saved;
      },
      onSuccess: (voice) => queryClient.setQueryData(voiceKey, voice),
    }),
    remove: useMutation({
      mutationFn: () => InstructorVoiceApi.remove(),
      onSuccess: () => queryClient.setQueryData<InstructorVoice>(voiceKey, (voice) => (voice ? { ...voice, status: "NONE", previewUrl: null, error: null, updatedAt: null } : voice)),
    }),
  };
}
