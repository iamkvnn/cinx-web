import { Link } from "react-router";
import { Compass, House } from "lucide-react";
import { useTranslation } from "react-i18next";
import { LearnFooter } from "@/features/catalog/components/LearnFooter";
import { LearnNav } from "@/features/catalog/components/LearnNav";
import { usePageTitle } from "./PageTitle";

/** Unknown routes: the learner frame with a short message and the two ways back. */
export function NotFoundPage() {
  const { t } = useTranslation();
  usePageTitle(t("notFound.title"));
  return (
    <div className="flex min-h-screen flex-col bg-canvas font-learn text-fg">
      <LearnNav />
      <main className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-20 text-center">
        <p className="m-0 text-6xl font-extrabold leading-none tracking-[-0.03em] text-brand tabular-nums">404</p>
        <h1 className="m-0 mt-2 text-[26px] font-extrabold leading-tight tracking-[-0.02em]">{t("notFound.title")}</h1>
        <p className="m-0 max-w-[44ch] text-[15px] leading-relaxed text-fg-muted">{t("notFound.text")}</p>
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <Link to="/" className="tactile inline-flex h-11 items-center gap-2 rounded-[14px] bg-brand px-5 text-sm font-extrabold text-on-brand hover:bg-brand-hover">
            <House aria-hidden className="size-4" />{t("notFound.home")}
          </Link>
          <Link
            to="/courses"
            className="inline-flex h-11 items-center gap-2 rounded-[14px] bg-surface px-5 text-sm font-bold text-fg shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:bg-soft"
          >
            <Compass aria-hidden className="size-4" />{t("notFound.explore")}
          </Link>
        </div>
      </main>
      <LearnFooter />
    </div>
  );
}
