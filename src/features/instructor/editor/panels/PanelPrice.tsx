import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useEditor } from "../editor-context";
import type { CourseForm, CourseFormErrors } from "../lib/course-form";
import { discountPercent, formatMoney, groupDigits, hoursMinutes, parseMoney } from "../lib/format";
import { inputClass } from "../ui/field-classes";
import { Card, Field, Switch } from "../ui/fields";

/** What the platform keeps of each sale (ui-spec § Giá bán & chứng chỉ: "Bạn nhận mỗi đơn" after the 30% fee). */
const PLATFORM_FEE = 0.3;

const DISCOUNT_ERROR = { gte: "editor.price.discountedError", min: "editor.price.discountedMin" } as const;
const shownPrice = (typed: string) => parseMoney(typed);

interface PanelPriceProps {
  form: CourseForm;
  errors: CourseFormErrors;
  onChange: (patch: Partial<CourseForm>) => void;
  /** minutes */
  duration: number;
  /** an editor writes content only: the server refuses their change to the price or the certificate */
  saleLocked?: boolean;
}

/** Giá bán & chứng chỉ (ew-editor ?price, ?priceerr): the two prices, the certificate, and the buyer's card. */
export function PanelPrice({ form, errors, onChange, duration, saleLocked = false }: PanelPriceProps) {
  const { t, i18n } = useTranslation("studio");
  const lang = i18n.language;
  const off = discountPercent(shownPrice(form.price), form.discounted.trim() ? shownPrice(form.discounted) : null);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_300px] items-start gap-5 max-[1300px]:grid-cols-1">
      <fieldset disabled={saleLocked} className={`m-0 min-w-0 border-0 p-0 ${saleLocked ? "opacity-60" : ""}`}>
        {saleLocked ? <p className="m-0 mb-3 text-sm font-medium leading-snug text-fg-muted">{t("editor.price.saleLocked")}</p> : null}
        <Card title={t("editor.price.sale")}>
          <div className="grid grid-cols-2 items-start gap-4 max-sm:grid-cols-1">
            <Field id="price-original" label={t("editor.price.original")} note="₫" error={errors.price ? t("editor.price.originalError") : undefined} className="mb-0">
              <input
                id="price-original"
                inputMode="numeric"
                value={groupDigits(form.price, lang)}
                onChange={(e) => onChange({ price: String(parseMoney(e.target.value) ?? "") })}
                aria-invalid={errors.price || undefined}
                aria-describedby="price-original-d"
                className={inputClass(errors.price, "tabular-nums")}
              />
            </Field>
            <Field
              id="price-discounted"
              label={t("editor.price.discounted")}
              note={t("editor.price.discountedNote")}
              error={errors.discounted ? t(DISCOUNT_ERROR[errors.discounted]) : undefined}
              hint={errors.discounted === null && off !== null ? <span className="inline-flex h-[22px] items-center rounded-md bg-ok-subtle px-2 text-xs font-bold text-ok-strong">{t("editor.price.off", { n: off })}</span> : undefined}
              className="mb-0"
            >
              <input
                id="price-discounted"
                inputMode="numeric"
                value={groupDigits(form.discounted, lang)}
                onChange={(e) => onChange({ discounted: String(parseMoney(e.target.value) ?? "") })}
                placeholder={t("editor.price.noDiscount")}
                aria-invalid={errors.discounted !== null || undefined}
                aria-describedby="price-discounted-d"
                className={inputClass(errors.discounted !== null, "tabular-nums")}
              />
            </Field>
          </div>
        </Card>

        <Card title={t("editor.price.certificate")}>
          <Switch
            id="price-certificate"
            checked={form.hasCertificate}
            onChange={(on) => onChange({ hasCertificate: on, certificateTitle: on && !form.certificateTitle.trim() ? form.title.trim() : form.certificateTitle })}
            label={t("editor.price.certificateOn")}
          />
          {form.hasCertificate ? (
            <input
              value={form.certificateTitle}
              onChange={(e) => onChange({ certificateTitle: e.target.value })}
              aria-label={t("editor.price.certificate")}
              className={inputClass(false, "mt-1.5")}
            />
          ) : null}
          <p className="m-0 mt-2 text-xs font-medium leading-snug text-fg-subtle">{t("editor.price.certificateHint")}</p>
        </Card>
      </fieldset>

      <BuyerView form={form} errors={errors} duration={duration} />
    </div>
  );
}

/** What a buyer would see: the typed prices while they are valid, otherwise the saved ones. */
function BuyerView({ form, errors, duration }: Pick<PanelPriceProps, "form" | "errors" | "duration">) {
  const { t, i18n } = useTranslation("studio");
  const { course, lessons } = useEditor();
  const lang = i18n.language;
  const priceOk = !errors.price && errors.discounted === null;
  const { price, discounted } = priceOk ? typedPrices(form) : savedPrices(course);
  const off = discountPercent(price, discounted);
  const pay = off !== null && discounted !== null ? discounted : (price ?? 0);
  const fee = Math.round(pay * PLATFORM_FEE);
  const { h } = hoursMinutes(duration);
  const money = (n: number) => `${formatMoney(n, lang)} ₫`;

  return (
    <div>
      <div className="overflow-hidden rounded-[14px] bg-surface shadow-[0_0_0_1px_var(--color-line),0_6px_20px_rgba(20,19,43,.06)]">
        {course.images?.[0]?.imageUrl ? <img src={course.images[0].imageUrl} alt="" className="block aspect-video w-full object-cover" /> : <div aria-hidden className="aspect-video w-full bg-soft" />}
        <div className="p-4">
          <small className="mb-2.5 block text-xs font-semibold uppercase tracking-[.06em] text-fg-subtle">{t("editor.price.preview")}</small>
          <div className="flex items-baseline gap-2">
            <b className="text-2xl font-bold leading-none tabular-nums">{price ? money(pay) : "—"}</b>
            {off !== null && price ? <s className="text-sm text-fg-subtle tabular-nums">{money(price)}</s> : null}
            {off !== null ? <span className="ml-auto rounded-md bg-ok-subtle px-2 py-1 text-xs font-bold leading-none text-ok-strong">−{off}%</span> : null}
          </div>
          <div aria-hidden className="mt-3 grid h-10 place-items-center rounded-[10px] bg-brand text-[13.5px] font-semibold text-on-brand opacity-90">{t("editor.price.buy")}</div>
          <ul className="m-0 mt-3 grid list-none gap-[7px] p-0 text-[12.5px] leading-snug text-fg-muted">
            <li className="flex items-center gap-2"><Check aria-hidden className="size-3.5 text-ok" />{t("editor.price.includesLessons", { count: lessons.length, h })}</li>
            {form.hasCertificate ? <li className="flex items-center gap-2"><Check aria-hidden className="size-3.5 text-ok" />{t("editor.price.includesCertificate")}</li> : null}
            <li className="flex items-center gap-2"><Check aria-hidden className="size-3.5 text-ok" />{t("editor.price.includesLifetime")}</li>
          </ul>
        </div>
      </div>
      <dl className="m-0 mt-3.5 rounded-xl bg-canvas p-3.5 text-[12.5px] leading-snug text-fg-muted">
        <div className="flex justify-between py-[3px]"><dt>{t("editor.price.buyerPays")}</dt><dd className="m-0 font-semibold tabular-nums text-fg">{money(pay)}</dd></div>
        <div className="flex justify-between py-[3px]"><dt>{t("editor.price.fee", { p: Math.round(PLATFORM_FEE * 100) })}</dt><dd className="m-0 font-semibold tabular-nums text-fg">− {money(fee)}</dd></div>
        <div className="mt-1.5 flex justify-between border-t border-line pt-2"><dt>{t("editor.price.youGet")}</dt><dd className="m-0 text-[15px] font-bold tabular-nums text-ok-strong">{money(pay - fee)}</dd></div>
      </dl>
    </div>
  );
}

function typedPrices(form: CourseForm) {
  return { price: parseMoney(form.price), discounted: form.discounted.trim() ? parseMoney(form.discounted) : null };
}

function savedPrices(course: { price?: number | null; discountedPrice?: number | null }) {
  return { price: Math.round(course.price ?? 0) || null, discounted: Math.round(course.discountedPrice ?? 0) || null };
}
