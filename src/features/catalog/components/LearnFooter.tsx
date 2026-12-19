import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { usePolicies } from "@/features/policies/api/queries";
import { policyPath } from "@/features/policies/lib/policy";
import { setLanguage, type Language } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";

const LANGUAGES: { id: Language; label: string }[] = [
  { id: "vi", label: "Tiếng Việt" },
  { id: "en", label: "English" },
];

/**
 * Dark learner footer with the VI/EN switch (the only language control, spec § Copy). `compact`: one light line for
 * the purchase pages (copyright, terms, refund, language), so nothing pulls the buyer away.
 */
export function LearnFooter({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation();
  const policies = usePolicies();
  if (compact) {
    return (
      // one centred row, clear of the assistant button at the bottom right; a phone wraps it and keeps room under it
      <footer className="border-t border-line bg-surface py-5 font-learn text-sm text-fg-muted max-sm:pb-fab">
        <div className="mx-auto flex max-w-400 flex-wrap items-center justify-center gap-x-6 gap-y-3 px-8 max-sm:px-4">
          <span>© {new Date().getFullYear()} cinx</span>
          <Link to={policyPath(policies.data, "TERMS")} className="inline-flex min-h-6 items-center hover:text-fg hover:underline">{t("footer.terms")}</Link>
          <Link to={policyPath(policies.data, "REFUND")} className="inline-flex min-h-6 items-center hover:text-fg hover:underline">{t("footer.refund")}</Link>
          <Languages light />
        </div>
      </footer>
    );
  }
  const columns = [
    { title: t("footer.explore"), links: [{ to: "/courses", label: t("footer.allCourses") }, { to: "/learning-paths", label: t("footer.paths") }, { to: "/plans", label: t("footer.pricing") }] },
    { title: t("footer.instructors"), links: [{ to: "/teach", label: t("footer.teach") }] },
    { title: t("footer.about"), links: [{ to: policyPath(policies.data, "TERMS"), label: t("footer.terms") }] },
    {
      title: t("footer.support"),
      links: [
        { to: policyPath(policies.data, "PRIVACY"), label: t("footer.privacy") },
        { to: policyPath(policies.data, "REFUND"), label: t("footer.refund") },
      ],
    },
  ];

  return (
    <footer className="bg-ink pb-fab pt-11 font-learn text-sm text-white/70">
      <div className="mx-auto max-w-400 px-8">
        <div className="grid grid-cols-[1.4fr_repeat(4,1fr)] gap-6 max-lg:grid-cols-2">
          <div>
            <span className="flex items-center gap-2 text-2xl font-extrabold tracking-tighter text-white">
              <svg viewBox="0 0 32 32" aria-hidden className="size-7.5 text-brand">
                <rect width="32" height="32" rx="10" fill="currentColor" />
                <path d="M9 21.5c3.2 0 3.6-11 7-11s3.8 11 7 11" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" />
              </svg>
              cinx
            </span>
            <p className="mt-3 max-w-75 text-sm leading-relaxed text-white/70">{t("footer.tagline")}</p>
          </div>
          {columns.map((column) => (
            <div key={column.title}>
              <h2 className="mb-2 text-sm font-extrabold text-white">{column.title}</h2>
              {column.links.map((link) => (
                <Link key={link.label} to={link.to} className="block leading-7 hover:text-white">{link.label}</Link>
              ))}
            </div>
          ))}
        </div>
        <div className="mt-8 flex items-center gap-5 border-t border-white/10 pt-4 text-sm">
          <span>© {new Date().getFullYear()} cinx</span>
          <span className="flex-1" />
          <Languages />
        </div>
      </div>
    </footer>
  );
}

function Languages({ light = false }: { light?: boolean }) {
  const { t, i18n } = useTranslation();
  return (
    <div role="group" aria-label={t("footer.language")} className={cn("inline-flex gap-1 rounded-md p-0.75", light ? "bg-soft" : "bg-white/10")}>
      {LANGUAGES.map((language) => {
        const on = i18n.language === language.id;
        return (
          <button
            key={language.id}
            type="button"
            aria-pressed={on}
            onClick={() => setLanguage(language.id)}
            className={cn("rounded-sm px-2.5 py-1", on ? (light ? "bg-surface font-bold text-fg shadow-xs" : "bg-white font-bold text-ink") : light ? "hover:text-fg" : "text-white/80 hover:text-white")}
          >
            {language.label}
          </button>
        );
      })}
    </div>
  );
}
