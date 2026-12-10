import { useId, useState } from "react";
import { useTranslation } from "react-i18next";

/** Five questions a visitor asks before signing up; every answer restates what the product already does. One open at a time. */
export function LandingFaq() {
  const { t } = useTranslation("home");
  const items = t("faq.items", { returnObjects: true }) as [string, string][];
  const [open, setOpen] = useState(0);
  const uid = useId();
  return (
    <section className="ld-faq">
      <div className="ld-wrap is-narrow">
        <div className="ld-head is-center"><h3>{t("faq.title")}</h3></div>
        {items.map(([q, a], i) => {
          const isOpen = i === open;
          return (
            <div key={q} className="ld-faq-item" data-open={isOpen || undefined}>
              <h4>
                <button type="button" id={`${uid}-q${i}`} aria-expanded={isOpen} aria-controls={`${uid}-a${i}`} onClick={() => setOpen(isOpen ? -1 : i)}>
                  {q}<i aria-hidden />
                </button>
              </h4>
              <div id={`${uid}-a${i}`} role="region" aria-labelledby={`${uid}-q${i}`} className="ld-faq-body">
                <div><p>{a}</p></div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
