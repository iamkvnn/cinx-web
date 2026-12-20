import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useSearchParams } from "react-router";
import { validate, type ProfileDraft } from "@/features/profile/lib/profile-data";
import { toApiError } from "@/shared/api/errors";
import { usePageTitle } from "@/shared/components/PageTitle";
import { previewProposal } from "@/shared/config/preview";
import { useDecorativeMotionOff } from "@/shared/lib/use-decorative-motion-off";
import type { LearningProfileAnswers } from "@/shared/types";
import { onboardProfile } from "../api/profile-onboarding";
import { useAuthStore } from "../auth-store";
import { completeOnboarding } from "../complete-onboarding";
import { logout } from "../session";
import { buildRequest, useAgreement, useBodyKey, useOnboardingTopics, type OnboardingStep } from "../onboarding/onboarding-data";
import { TitleRefContext, previewStartStep, type OnboardingFlow } from "../onboarding/onboarding-flow";
import { OnboardingStage } from "../onboarding/OnboardingStage";
import { useWelcomeScene } from "../onboarding/scene/store";

/**
 * /onboarding — first sign-in: the name, four goal questions one at a time, the topics, then the finish (ui-spec in
 * claude-dev/2026-11-01-ui-v2-onboarding). The routing reads the profile, not the token, so once the profile is saved
 * the app opens in the SPA with the same session: through the welcome scene (its egg waits in the owl corner), or
 * straight away with effects off.
 */
export function OnboardingPage() {
  const { t } = useTranslation("onboarding");
  const [params] = useSearchParams();
  const returnUrl = params.get("returnUrl") || "/";
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const claims = useAuthStore((s) => s.claims);
  const still = useDecorativeMotionOff();
  usePageTitle(t("title"));

  // a dev preview frame can open on a later step or on the finish
  const [step, setStep] = useState<OnboardingStep>(() => (import.meta.env.DEV ? previewStartStep() : 1));
  const [draft, setDraft] = useState<ProfileDraft>({ name: claims?.name ?? "", phone: "", gender: null, bio: "" });
  const [attempted, setAttempted] = useState(false);
  const [topicIds, setTopicIds] = useState<string[]>([]);
  // ob-filled: a preview frame with every question answered
  const [answers, setAnswers] = useState<LearningProfileAnswers>(() =>
    previewProposal("ob-filled") ? { goal: "CAREER_START", level: "BEGINNER", minutesPerDay: 30, contentLanguage: "VI" } : {});
  const [goalSkipped, setGoalSkipped] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);

  const topics = useOnboardingTopics();
  const agreement = useAgreement();
  const keyFor = useBodyKey();
  const errors = useMemo(() => (attempted ? validate(draft) : {}), [attempted, draft]);

  // the welcome scene's egg sits in the owl corner while onboarding is open, so its Rive splash is over by the finish
  useEffect(() => {
    const scene = useWelcomeScene.getState();
    scene.arm();
    if (previewProposal("onboarding-done")) scene.play({ topics: [], to: returnUrl });
    return () => useWelcomeScene.getState().disarm();
  }, [returnUrl]);

  /** The profile is saved: the scene opens the app, or the app opens at once with effects off. */
  function enter() {
    setStep(4);
    if (still) void navigate(returnUrl, { replace: true });
    else {
      const chosen = new Set(topicIds);
      useWelcomeScene.getState().play({ topics: (topics.data ?? []).filter((topic) => chosen.has(topic.id)).map((topic) => topic.name), to: returnUrl });
    }
  }

  // set at the click itself: `isPending` only turns true after a render, so a quick second click would send again
  const sending = useRef(false);
  const mutation = useMutation({
    mutationFn: (body: ReturnType<typeof buildRequest>) => onboardProfile(body, keyFor(body)),
    onSettled: () => {
      sending.current = false;
    },
    onSuccess: async (response) => {
      await completeOnboarding(queryClient, response.data);
      enter();
    },
    // The profile is already there (a first attempt reached the server): the same ending
    onError: async (error) => {
      if (toApiError(error)?.status !== 409) return;
      await completeOnboarding(queryClient);
      enter();
    },
  });

  // Move focus to the new screen's question so a keyboard or screen-reader user lands on it (not on first paint)
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) titleRef.current?.focus();
    opened.current = true;
  }, [step]);

  // ob-filled: two topics already picked, so the preview shows what the choices change
  useEffect(() => {
    if (previewProposal("ob-filled") && topics.data) setTopicIds((ids) => (ids.length ? ids : topics.data.slice(0, 2).map((topic) => topic.id)));
  }, [topics.data]);

  function next() {
    setAttempted(true);
    const found = validate(draft);
    if (!found.name && !found.phone) setStep(2);
  }

  function finish(withTopics: boolean) {
    if (sending.current) return;
    sending.current = true;
    const policyIds = agreement.required ? agreement.ids : [];
    mutation.mutate(buildRequest(draft, withTopics ? topicIds : [], policyIds, goalSkipped ? {} : answers));
  }

  const flow: OnboardingFlow = {
    step, setStep, draft, errors, next, answers, setAnswers, topics, topicIds, agreement, agreed, setAgreed, finish,
    patchDraft: (patch) => setDraft((d) => ({ ...d, ...patch })),
    toggleTopic: (id) => setTopicIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id])),
    leaveGoal: (skipped) => {
      setGoalSkipped(skipped);
      setStep(3);
    },
    busy: mutation.isPending,
    failed: mutation.isError && toApiError(mutation.error)?.status !== 409,
    start: () => void navigate(returnUrl, { replace: true }),
    signOut: () => void logout(),
  };
  return <TitleRefContext value={titleRef}><OnboardingStage flow={flow} /></TitleRefContext>;
}
