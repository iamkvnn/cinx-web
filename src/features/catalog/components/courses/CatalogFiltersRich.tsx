import { useState, type ReactNode } from "react";
import { Star } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { CategoryResponse } from "@/shared/types";
import { formatNumber, formatVnd } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import { Switch } from "@/shared/ui/Switch";
import { DURATION_PRESETS, PRICE_PRESETS, activeFilters, pricePreset, withoutFilters, type CatalogState } from "./catalogUrl";

interface CatalogFiltersRichProps {
  state: CatalogState;
  categories: CategoryResponse[];
  totalCount?: number;
  onChange: (next: CatalogState) => void;
  /** The sheet has its own title and clear-all footer, so it leaves this heading out. */
  heading?: boolean;
}

// the slider's range; a price above it reads as "trở lên"
const PRICE_MAX = 2_000_000;
const PRICE_STEP = 50_000;

/** One group: a plain title, its own "Bỏ chọn" while set, then its control; thin rules between groups. */
function Group({ title, onReset, children }: { title: string; onReset?: () => void; children: ReactNode }) {
  const { t } = useTranslation("catalog");
  return (
    <fieldset className="m-0 min-w-0 border-0 border-t border-line p-0 py-5">
      <legend className="float-left mb-3 flex w-full items-baseline justify-between text-sm font-extrabold text-fg">
        {title}
        {onReset ? <button type="button" onClick={onReset} className="min-h-6 text-xs font-bold text-fg-subtle underline-offset-2 hover:text-fg hover:underline">{t("filters.reset")}</button> : null}
      </legend>
      <div className="clear-both">{children}</div>
    </fieldset>
  );
}

/** A radio row: the mark, the label, a quiet count. */
function Row({ on, onClick, count, children }: { on: boolean; onClick: () => void; count?: number; children: ReactNode }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onClick} className="group flex min-h-9 w-full items-center gap-2.5 text-left text-sm">
      <span aria-hidden className={cn("grid size-4 shrink-0 place-items-center rounded-full ring-1 transition-colors duration-fast", on ? "ring-brand" : "ring-line-strong group-hover:ring-fg-subtle")}>
        {on ? <span className="size-2 rounded-full bg-brand" /> : null}
      </span>
      <span className={cn("min-w-0 flex-1 truncate", on ? "font-bold text-fg" : "text-fg-muted group-hover:text-fg")}>{children}</span>
      {count !== undefined ? <span className="text-xs tabular-nums text-fg-subtle">{formatNumber(count)}</span> : null}
    </button>
  );
}

/** A chip of a set where one or none is on. */
function Pick({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn("min-h-8 rounded-md px-3 text-sm font-semibold ring-1 transition-colors duration-fast", on ? "bg-fg text-surface ring-fg" : "text-fg-muted ring-line hover:text-fg hover:ring-line-strong")}
    >
      {children}
    </button>
  );
}

/** Two thumbs on one track; the URL changes when a thumb is let go, not on every step. */
function PriceRange({ state, onChange }: { state: CatalogState; onChange: (from?: number, to?: number) => void }) {
  const { t } = useTranslation("catalog");
  const [low, setLow] = useState(state.priceFrom ?? 0);
  const [high, setHigh] = useState(state.priceTo ?? PRICE_MAX);
  const [seen, setSeen] = useState({ from: state.priceFrom, to: state.priceTo });
  if (seen.from !== state.priceFrom || seen.to !== state.priceTo) {
    setSeen({ from: state.priceFrom, to: state.priceTo });
    setLow(state.priceFrom ?? 0);
    setHigh(state.priceTo ?? PRICE_MAX);
  }
  const commit = () => onChange(low > 0 ? low : undefined, high < PRICE_MAX ? high : undefined);
  const pct = (v: number) => `${(v / PRICE_MAX) * 100}%`;
  const thumb = "pointer-events-none absolute inset-x-0 top-0 h-6 w-full appearance-none bg-transparent [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-fg [&::-moz-range-thumb]:bg-surface [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-fg [&::-webkit-slider-thumb]:bg-surface";
  return (
    <div>
      {/* audit skip, agreed with the operator: the two range inputs are pointer-events-none so both thumbs drag, which elementFromPoint reads as covered */}
      <div data-audit-skip className="relative h-6">
        <span aria-hidden className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-line-strong" />
        <span aria-hidden className="absolute top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-fg" style={{ left: pct(low), right: `calc(100% - ${pct(high)})` }} />
        <input type="range" aria-label={t("filters.from")} min={0} max={PRICE_MAX} step={PRICE_STEP} value={low} onChange={(e) => setLow(Math.min(Number(e.target.value), high - PRICE_STEP))} onPointerUp={commit} onKeyUp={commit} className={thumb} />
        <input type="range" aria-label={t("filters.to")} min={0} max={PRICE_MAX} step={PRICE_STEP} value={high} onChange={(e) => setHigh(Math.max(Number(e.target.value), low + PRICE_STEP))} onPointerUp={commit} onKeyUp={commit} className={thumb} />
      </div>
      <p className="m-0 mt-2 flex justify-between text-xs font-semibold tabular-nums text-fg-muted">
        <span>{formatVnd(low)}</span>
        <span>{high >= PRICE_MAX ? t("filters.priceAndUp", { price: formatVnd(PRICE_MAX) }) : formatVnd(high)}</span>
      </p>
    </div>
  );
}

/**
 * The catalog filters as a quiet typographic column (Relume's category filters): no icons, one control
 * kind per group, a local "Bỏ chọn", thin rules. Every choice applies at once, as before.
 */
export function CatalogFiltersRich({ state, categories, totalCount, onChange, heading = true }: CatalogFiltersRichProps) {
  const { t } = useTranslation("catalog");
  const set = (patch: Partial<CatalogState>) => onChange({ ...state, ...patch, page: 1 });
  const applied = activeFilters(state).length;
  const preset = pricePreset(state);

  return (
    <div className={heading ? "pb-6" : "pb-2 [&>fieldset:first-of-type]:border-t-0"}>
      {heading ? (
        <div className="flex items-baseline justify-between pb-4 pt-6">
          <h2 className="m-0 text-lg font-extrabold text-fg">{t("filters.open")}</h2>
          {applied > 0 ? <button type="button" onClick={() => onChange(withoutFilters(state))} className="min-h-6 text-sm font-bold text-brand hover:underline">{t("filters.clearAll")}</button> : null}
        </div>
      ) : null}

      <Group title={t("filters.topic")} onReset={state.categoryId ? () => set({ categoryId: undefined }) : undefined}>
        <div role="radiogroup" aria-label={t("filters.topic")}>
          <Row on={!state.categoryId} onClick={() => set({ categoryId: undefined })} count={totalCount}>{t("filters.all")}</Row>
          {categories.filter((c) => c.id && c.name).map((c) => (
            <Row key={c.id} on={state.categoryId === c.id} onClick={() => set({ categoryId: c.id })} count={c.courseCount}>{c.name}</Row>
          ))}
        </div>
      </Group>

      <Group title={t("filters.price")} onReset={state.priceFrom !== undefined || state.priceTo !== undefined ? () => set({ priceFrom: undefined, priceTo: undefined }) : undefined}>
        <PriceRange state={state} onChange={(priceFrom, priceTo) => set({ priceFrom, priceTo })} />
        <div className="mt-3 flex flex-wrap gap-2">
          {PRICE_PRESETS.map((p) => (
            <Pick key={p.id} on={preset?.id === p.id} onClick={() => set(preset?.id === p.id ? { priceFrom: undefined, priceTo: undefined } : { priceFrom: p.from, priceTo: p.to })}>{t(p.labelKey)}</Pick>
          ))}
        </div>
      </Group>

      <Group title={t("filters.duration")} onReset={state.duration ? () => set({ duration: undefined }) : undefined}>
        <div className="flex flex-wrap gap-2">
          {DURATION_PRESETS.map((d) => (
            <Pick key={d.id} on={state.duration === d.id} onClick={() => set({ duration: state.duration === d.id ? undefined : d.id })}>{t(d.labelKey)}</Pick>
          ))}
        </div>
      </Group>

      <Group title={t("filters.rating")} onReset={state.rating ? () => set({ rating: undefined }) : undefined}>
        <div role="radiogroup" aria-label={t("filters.rating")}>
          {[4, 3].map((n) => (
            <Row key={n} on={state.rating === n} onClick={() => set({ rating: state.rating === n ? undefined : n })}>
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className="inline-flex">{Array.from({ length: 5 }, (_, i) => <Star key={i} className={cn("size-3.5", i < n ? "fill-star text-star" : "text-line-strong")} />)}</span>
                {t(n === 4 ? "filters.rating4" : "filters.rating3")}
              </span>
            </Row>
          ))}
        </div>
      </Group>

      <Group title={t("filters.more")}>
        <div className="flex flex-col gap-3.5">
          <Switch checked={state.cert} onCheckedChange={(cert) => set({ cert })} label={t("filters.certificate")} />
          <Switch checked={state.sale} onCheckedChange={(sale) => set({ sale })} label={t("filters.onSale")} />
        </div>
      </Group>
    </div>
  );
}
