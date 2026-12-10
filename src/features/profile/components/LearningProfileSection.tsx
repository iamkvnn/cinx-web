import { useState, type Ref } from "react";
import { RefreshCw, WifiOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { TopicPills } from "@/features/auth/onboarding/TopicPills";
import { useOnboardingTopics } from "@/features/auth/onboarding/onboarding-data";
import { useToastStore } from "@/shared/stores/toast-store";
import type { LearningProfile, LearningProfileAnswers } from "@/shared/types";
import { Button } from "@/shared/ui/Button";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { Switch } from "@/shared/ui/Switch";
import { useLearningProfile, useLearningProfileWrite } from "../api/queries";
import { LearningProfileFields } from "./LearningProfileFields";
import { SectionHead, SettingRow, SettingsGroup } from "./SettingsParts";

const pick = (p: LearningProfileAnswers) => ({ goal: p.goal ?? null, level: p.level ?? null, minutesPerDay: p.minutesPerDay ?? null, contentLanguage: p.contentLanguage ?? null });

/** Hồ sơ học tập: privacy switches that apply at once, then the answers and topics, saved together. */
export function LearningProfileSection({ headingRef }: { headingRef?: Ref<HTMLHeadingElement> }) {
  const { t } = useTranslation("profile");
  const profile = useLearningProfile();
  let body;
  if (profile.isPending) body = <div className="flex flex-col gap-4">{[0, 1].map((i) => <Skeleton key={i} className="h-40 rounded-lg" />)}</div>;
  else if (profile.isError || !profile.data) body = <StateCard framed tone="error" icon={<WifiOff aria-hidden />} title={t("learning.loadFailed")} actions={<Button onClick={() => void profile.refetch()}><RefreshCw aria-hidden />{t("learning.retry")}</Button>} />;
  else body = <LearningEditor profile={profile.data} />;
  return (
    <>
      <SectionHead title={t("learning.title")} meta={t("learning.sub")} headingRef={headingRef} />
      {body}
    </>
  );
}

function LearningEditor({ profile }: { profile: LearningProfile }) {
  const { t } = useTranslation("profile");
  const addToast = useToastStore((s) => s.addToast);
  const topics = useOnboardingTopics();
  const { save } = useLearningProfileWrite();
  const [answers, setAnswers] = useState<LearningProfileAnswers>(() => pick(profile));
  const [topicIds, setTopicIds] = useState<string[]>(profile.categoryIds);
  const consent = profile.personalizationConsent;
  const dirty = JSON.stringify(pick(answers)) !== JSON.stringify(pick(profile)) || [...topicIds].sort((a, b) => a.localeCompare(b)).join() !== [...profile.categoryIds].sort((a, b) => a.localeCompare(b)).join();

  // a privacy switch applies at once, with the stored answers rather than unsaved edits
  function toggle(change: { personalizationConsent?: boolean; usageAnalyticsConsent?: boolean }) {
    save.mutate({ ...pick(profile), categoryIds: profile.categoryIds, personalizationConsent: consent, ...change }, { onError: () => addToast(t("learning.failed"), "error") });
  }
  function submit() {
    save.mutate({ ...pick(answers), categoryIds: topicIds, personalizationConsent: consent }, {
      onSuccess: () => addToast(t("learning.saved"), "success"),
      onError: () => addToast(t("learning.failed"), "error"),
    });
  }

  return (
    <>
      <SettingsGroup title={t("v2.groups.privacy")}>
        <SettingRow label={t("learning.consent")} htmlFor="profile-consent" help={consent ? t("learning.consentOn") : t("learning.consentOff")}>
          <Switch id="profile-consent" checked={consent} disabled={save.isPending} onCheckedChange={(v) => toggle({ personalizationConsent: v })} />
        </SettingRow>
        <SettingRow label={t("learning.usage")} htmlFor="profile-usage" help={profile.usageAnalyticsConsent ? t("learning.usageOn") : t("learning.usageOff")}>
          <Switch id="profile-usage" checked={profile.usageAnalyticsConsent} disabled={save.isPending} onCheckedChange={(v) => toggle({ usageAnalyticsConsent: v })} />
        </SettingRow>
      </SettingsGroup>
      <SettingsGroup title={t("v2.groups.goals")}>
        <div className="px-5 py-5"><LearningProfileFields value={answers} onChange={setAnswers} /></div>
        <SettingRow label={t("v2.groups.topics")} help={t("learning.topicsNote")} stack>
          {topics.isPending ? <Skeleton className="h-10 rounded-full" /> : <TopicPills topics={topics.data ?? []} selected={topicIds} onToggle={(id) => setTopicIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))} />}
        </SettingRow>
        <div className="flex items-center justify-end gap-2 px-5 py-4">
          {dirty ? <Button variant="ghost" onClick={() => { setAnswers(pick(profile)); setTopicIds(profile.categoryIds); }}>{t("form.reset")}</Button> : null}
          <Button variant="tactile" disabled={!dirty} loading={save.isPending} onClick={submit}>{t("learning.save")}</Button>
        </div>
      </SettingsGroup>
    </>
  );
}
