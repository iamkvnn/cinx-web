import { useQuery } from "@tanstack/react-query";
import { useRef } from "react";
import { usePolicies } from "@/features/policies/api/queries";
import { publishedPolicies } from "@/features/policies/lib/policy";
import type { ProfileDraft } from "@/features/profile/lib/profile-data";
import { CategoryApi } from "@/shared/api/endpoints/course-api";
import { newIdempotencyKey } from "@/shared/api/idempotency";
import type { LearningProfileAnswers } from "@/shared/types";
import type { OnboardProfileRequest } from "../api/profile-onboarding";

/** 1 Về bạn, 2 Mục tiêu học, 3 Sở thích; 4 is the finish. */
export type OnboardingStep = 1 | 2 | 3 | 4;

export interface Topic {
  id: string;
  name: string;
  courseCount: number;
}

/** The categories a learner can pick: those with at least one published course, busiest first. Public, so it works before the token is complete. */
export function useOnboardingTopics() {
  return useQuery({
    queryKey: ["onboarding", "categories"],
    queryFn: async () => (await CategoryApi.getAllCategories()).data ?? [],
    select: (list): Topic[] =>
      list
        .filter((c) => c.id && c.name && (c.courseCount ?? 0) > 0)
        .map((c) => ({ id: c.id!, name: c.name!, courseCount: c.courseCount ?? 0 }))
        .sort((a, b) => b.courseCount - a.courseCount || a.name.localeCompare(b.name)),
    staleTime: 5 * 60_000,
  });
}

/** The published Điều khoản and Chính sách bảo mật the learner agrees to. `required` is false when neither is published. */
export function useAgreement() {
  const list = usePolicies();
  const published = publishedPolicies(list.data);
  const terms = published.find((p) => p.policyType === "TERMS");
  const privacy = published.find((p) => p.policyType === "PRIVACY");
  return {
    pending: list.isPending,
    terms,
    privacy,
    required: Boolean(terms || privacy),
    ids: [terms?.id, privacy?.id].filter((id): id is string => Boolean(id)),
  };
}

/** `answers` empty means the goal step was skipped; the server records that, so the week page does not ask again. */
export function buildRequest(draft: ProfileDraft, topicIds: string[], policyIds: string[], answers: LearningProfileAnswers): OnboardProfileRequest {
  return {
    name: draft.name.trim(),
    gender: draft.gender ?? undefined,
    phoneNumber: draft.phone.trim() || undefined,
    bio: draft.bio.trim() || undefined,
    preferredCategoryIds: topicIds.length > 0 ? topicIds : undefined,
    acceptedPolicyIds: policyIds.length > 0 ? policyIds : undefined,
    learningProfile: {
      goal: answers.goal ?? undefined,
      level: answers.level ?? undefined,
      minutesPerDay: answers.minutesPerDay ?? undefined,
      contentLanguage: answers.contentLanguage ?? undefined,
    },
  };
}

/** One key per submitted body: a retry of the same body reuses it, a changed body gets a new one (the server answers 409 otherwise). */
export function useBodyKey() {
  const last = useRef<{ body: string; key: string } | null>(null);
  return (body: OnboardProfileRequest) => {
    const serial = JSON.stringify(body);
    if (!last.current || last.current.body !== serial) last.current = { body: serial, key: newIdempotencyKey() };
    return last.current.key;
  };
}
