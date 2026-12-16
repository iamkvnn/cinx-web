import { useQuery } from "@tanstack/react-query";
import { RefreshCw, WifiOff } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Navigate } from "react-router";
import { login, selectRoles, useAuthStore } from "@/features/auth";
import { currentProfileQuery } from "@/features/auth/profile-status";
import { LearnFooter } from "@/features/catalog/components/LearnFooter";
import { LearnNav } from "@/features/catalog/components/LearnNav";
import { usePageTitle } from "@/shared/components/PageTitle";
import { Button } from "@/shared/ui/Button";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { JourneyLayout } from "../components/JourneyLayout";
import { stageOf } from "../lib/application";
import { useApply } from "../lib/use-apply";

/** /teach, public: applying to teach and following the application. Instructors go straight to the Studio. */
export function TeachRoute() {
  const { t } = useTranslation("teach");
  usePageTitle(t("pageTitle"));
  const status = useAuthStore((s) => s.status);
  const roles = useAuthStore(selectRoles);
  const signedIn = status === "authenticated";
  const profile = useQuery({ ...currentProfileQuery, enabled: signedIn });
  // bio stays null until edited, so the introduction already on the profile shows in the form
  const [draft, setDraft] = useState<{ cv: File | null; bio: string | null }>({ cv: null, bio: null });
  const apply = useApply();

  if (signedIn && roles.includes("INSTRUCTOR")) return <Navigate to="/instructor" replace />;

  let body;
  if (status === "loading" || (signedIn && profile.isPending)) {
    body = <div aria-busy className="grid gap-6 py-6"><Skeleton className="h-64 w-full rounded-xl" /><Skeleton className="h-80 w-full rounded-xl" /></div>;
  } else if (signedIn && profile.isError) {
    body = (
      <StateCard headingLevel={2} tone="error" icon={<WifiOff />} title={t("error.title")} text={t("error.text")} className="py-16"
        actions={<Button onClick={() => void profile.refetch()}><RefreshCw aria-hidden />{t("error.retry")}</Button>} />
    );
  } else {
    const mine = signedIn ? profile.data ?? undefined : undefined;
    const stage = !signedIn ? "guest" : mine ? stageOf(mine) : "form";
    const current = { cv: draft.cv, bio: draft.bio ?? mine?.bio ?? "" };
    body = (
      <JourneyLayout stage={stage} profile={mine} draft={current} onChange={setDraft} sending={apply.isPending} failed={apply.isError}
        onSubmit={() => apply.mutate(current, { onSuccess: () => setDraft({ cv: null, bio: null }) })} onSignIn={() => void login("/teach")} />
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas font-learn text-fg">
      <LearnNav />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-8 sm:px-8">{body}</main>
      <LearnFooter />
    </div>
  );
}
