import type { useTranslation } from "react-i18next";
import type { Hotspot } from "../scene/world";
import type { CampusZone } from "@/shared/types";

/** The one-line prompt for the place the viewer stands at. Apart from the dialog so that file exports only components. */
export function hotspotPrompt(t: ReturnType<typeof useTranslation>["t"], spot: { kind: Hotspot["kind"]; zoneId?: string }, zones: CampusZone[]) {
  if (spot.kind === "zone") return t("hot.zone", { zone: zones.find((z) => z.id === spot.zoneId)?.title ?? "" });
  return t(`hot.${spot.kind}`);
}
