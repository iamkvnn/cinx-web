import type { TFunction } from "i18next";
import { formatVnd } from "@/shared/i18n";
import type { CategoryResponse } from "@/shared/types";
import { durationPreset, pricePreset, type CatalogState, type FilterKey } from "./catalogUrl";

/** The words a filter shows as a chip and in the `nores` relaxations. */
export function filterLabel(key: FilterKey, state: CatalogState, categories: CategoryResponse[], t: TFunction<"catalog">) {
  if (key === "categoryId") return categories.find((c) => c.id === state.categoryId)?.name ?? t("filters.topic");
  if (key === "instructorId") return t("filters.instructor");
  if (key === "rating") return t("filters.chipRating", { n: state.rating });
  if (key === "cert") return t("filters.certificate");
  if (key === "sale") return t("filters.onSale");
  if (key === "duration") return t(durationPreset(state)?.labelKey ?? "filters.duration");
  const preset = pricePreset(state);
  if (preset) return t(preset.labelKey);
  if (state.priceFrom !== undefined && state.priceTo !== undefined) return `${formatVnd(state.priceFrom)} – ${formatVnd(state.priceTo)}`;
  if (state.priceFrom !== undefined) return `≥ ${formatVnd(state.priceFrom)}`;
  return `≤ ${formatVnd(state.priceTo ?? 0)}`;
}
