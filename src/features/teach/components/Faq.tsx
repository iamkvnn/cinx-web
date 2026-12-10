import { useTranslation } from "react-i18next";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/shared/ui/Accordion";
import { BIO_MIN } from "../lib/application";

const QUESTIONS = ["prepare", "privacy", "rejected", "teach", "cost"] as const;

/** What people ask before applying, answered from the rules the backend enforces. */
export function Faq({ className }: { className?: string }) {
  const { t } = useTranslation("teach");
  return (
    <section className={className}>
      <h2 className="m-0 mb-2 px-4 text-sm font-bold text-fg-muted">{t("faq.title")}</h2>
      <Accordion type="single" collapsible defaultValue="prepare" className="rounded-lg bg-surface">
        {QUESTIONS.map((key) => (
          <AccordionItem key={key} value={key} className="border-line/60">
            <AccordionTrigger className="px-4 py-3.5 text-left text-sm font-semibold">{t(`faq.${key}.q`)}</AccordionTrigger>
            <AccordionContent>
              <p className="m-0 px-4 pb-4 text-sm leading-relaxed text-fg-muted">{t(`faq.${key}.a`, { count: BIO_MIN })}</p>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}
