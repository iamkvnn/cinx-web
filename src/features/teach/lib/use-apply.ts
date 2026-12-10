import { useMutation, useQueryClient } from "@tanstack/react-query";
import { currentProfileKey } from "@/features/auth/profile-status";
import { InstructorApplicationApi } from "@/shared/api/endpoints/user-api";
import type { Draft } from "./application";

/** Uploads a new CV (if one was picked) to its private slot, then sends the application with the introduction. */
async function send(draft: Draft) {
  let cvFileKey: string | undefined;
  if (draft.cv) {
    const signed = (await InstructorApplicationApi.cvUploadUrl(draft.cv.size)).data;
    if (!signed?.presignedUrl || !signed.fileKey) throw new Error("No upload link");
    // only the signed Content-Type: a private CV gets no public ACL
    const put = await fetch(signed.presignedUrl, { method: "PUT", body: draft.cv, headers: { "Content-Type": "application/pdf" } });
    if (!put.ok) throw new Error(`Upload failed: ${put.status}`);
    cvFileKey = signed.fileKey;
  }
  return (await InstructorApplicationApi.apply({ cvFileKey, bio: draft.bio.trim() })).data;
}

/** Sending the application; on success the profile cache holds the answer, so the page turns to "chờ duyệt". */
export function useApply() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: send,
    onSuccess: (profile) => {
      if (profile) queryClient.setQueryData(currentProfileKey, profile);
      else void queryClient.invalidateQueries({ queryKey: currentProfileKey });
    },
    // 400 "already active": the profile on screen is stale, so fetch the real one
    onError: () => void queryClient.invalidateQueries({ queryKey: currentProfileKey }),
  });
}
