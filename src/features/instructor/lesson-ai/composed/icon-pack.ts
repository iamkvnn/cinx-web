import { ICON_PACKS } from "./data/packs";

/** An icon pack of `cinx/contracts/lesson-style/icons/pack.schema.json`: SVG node data, never markup. */
export interface IconPackData {
  pack: string;
  viewBox: number;
  /** true: a stroke in the current colour and no fill (Lucide); false: filled */
  stroke: boolean;
  icons: { name: string; group: string; vi: string[]; en: string[]; nodes: [string, Record<string, string>][] }[];
}

const packs = ICON_PACKS as unknown as IconPackData[];
const index = new Map<string, { pack: IconPackData; icon: IconPackData["icons"][number] }>();
for (const pack of packs) for (const icon of pack.icons) index.set(`${pack.pack}:${icon.name}`, { pack, icon });

/** The icon `pack:name`, or undefined for an id the library does not hold: such a line has no icon (BR-AIS-26). */
export const findIcon = (id: string | null | undefined) => (id ? index.get(id) : undefined);
