import { Compass } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useLearningProfile, useLearningProfileWrite } from "@/features/profile/api/queries";
import { useToastStore } from "@/shared/stores/toast-store";

/** Asks a learner who never saw the profile questions to answer them (P1-06); "Để sau" stops it for good. */
export function ProfileInvite() {
  const { t } = useTranslation("week");
  const addToast = useToastStore((s) => s.addToast);
  const profile = useLearningProfile();
  const { skip } = useLearningProfileWrite();
  if (profile.data?.status !== "NONE") return null;

  return (
    <section className="rounded-[22px] bg-brand-subtle p-[18px] shadow-[0_0_0_1px_var(--color-line)]">
      <span className="flex items-center gap-2 text-[12.5px] font-extrabold tracking-[.04em] text-brand"><Compass aria-hidden className="size-4" />{t("profileInvite.eyebrow")}</span>
      <b className="mt-1.5 block text-[15px] font-extrabold leading-snug text-fg">{t("profileInvite.title")}</b>
      <p className="m-0 mt-1 text-[12.5px] font-semibold leading-snug text-fg-muted">{t("profileInvite.text")}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Link to="/user-profile?tab=learning" className="inline-flex h-9 items-center rounded-xl bg-brand px-3.5 text-[13px] font-extrabold text-on-brand hover:bg-brand-hover">
          {t("profileInvite.answer")}
        </Link>
        <button type="button" disabled={skip.isPending} onClick={() => skip.mutate(undefined, { onError: () => addToast(t("profileInvite.failed"), "error") })}
          className="inline-flex h-9 items-center rounded-xl px-3 text-[13px] font-bold text-fg-muted hover:bg-surface hover:text-fg disabled:opacity-60">
          {t("profileInvite.later")}
        </button>
      </div>
    </section>
  );
}
