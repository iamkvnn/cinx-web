import { Info } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { InstructorPublicResponse } from "@/shared/types";

/** The Giới thiệu tab: the bio's first paragraph as a lead (no heading repeating the tab), and how the figures are counted. */
export function AboutPanel({ profile }: { profile: InstructorPublicResponse }) {
  const { t } = useTranslation("instructors");
  const [lead, ...rest] = (profile.bio ?? "").split(/\n\s*\n|\n/).map((p) => p.trim()).filter(Boolean);
  return (
    <div className="mt-8 grid max-w-3xl gap-5">
      {lead ? (
        <>
          <p className="m-0 text-xl font-semibold leading-relaxed text-fg">{lead}</p>
          {rest.map((paragraph) => <p key={paragraph.slice(0, 40)} className="m-0 text-lg leading-relaxed text-fg">{paragraph}</p>)}
        </>
      ) : (
        <p className="m-0 text-base text-fg-muted">{t("about.empty", { name: profile.name })}</p>
      )}
      <aside className="mt-3 flex gap-3 rounded-lg bg-soft p-4">
        <Info aria-hidden className="mt-0.5 size-5 shrink-0 text-fg-subtle" />
        <div>
          <h2 className="m-0 text-sm font-semibold text-fg">{t("about.numbersHeading")}</h2>
          <p className="m-0 mt-1 text-sm leading-relaxed text-fg-muted">{t("about.numbers", { name: profile.name })}</p>
        </div>
      </aside>
    </div>
  );
}
