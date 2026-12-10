import { ArrowRight, Check, Coffee, Database, Hexagon, Braces, Terminal, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import type { LabEnvironmentId, LabEnvironmentImage } from "@/shared/types/lab-environment";
import { machineLine } from "./model";

const ICON: Record<LabEnvironmentId, LucideIcon> = { "ubuntu-base": Terminal, "ubuntu-node": Hexagon, "ubuntu-python": Braces, "ubuntu-java": Coffee, "ubuntu-postgres": Database };

function ImageIcon({ id }: { id: LabEnvironmentId }) {
  const Icon = ICON[id];
  return <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-ctl bg-ink text-white [&_svg]:size-4"><Icon /></span>;
}

/** What the image adds to the Ubuntu base, or the base's own tools. */
function toolsOf(image: LabEnvironmentImage) {
  const base = image.id === "ubuntu-base";
  const own = base ? image.tools.filter((x) => !x.startsWith("Ubuntu")) : image.tools.slice(7);
  return { own: own.slice(0, 5), base };
}

function Tools({ image }: { image: LabEnvironmentImage }) {
  const { t } = useTranslation("studio");
  const { own, base } = toolsOf(image);
  return (
    <ul aria-label={t("editor.labEnv.image.tools")} className="m-0 flex list-none flex-wrap gap-1 p-0">
      {own.map((x) => <li key={x} className="rounded-sm bg-canvas px-1.5 py-0.5 font-code text-xs text-fg-muted ring-1 ring-inset ring-line">{x}</li>)}
      {base ? null : <li className="px-1 py-0.5 text-xs text-fg-subtle">{t("editor.labEnv.image.plusBase")}</li>}
    </ul>
  );
}

interface Props {
  images: LabEnvironmentImage[];
  loading: boolean;
  disabled?: boolean;
  /** "pick": each card starts the lab (new lab); "choose": a radio group that changes the image of an existing lab */
  mode: "pick" | "choose";
  value?: LabEnvironmentId;
  onPick: (id: LabEnvironmentId) => void;
  className?: string;
}

/** The five base images as compact cards with their tools. */
export function ImageCards({ images, loading, disabled, mode, value, onPick, className }: Props) {
  const { t } = useTranslation("studio");
  if (loading || !images.length) return <span aria-busy aria-label={t("editor.lab.page.loading")} className="skeleton block h-48 rounded-md" />;
  const choose = mode === "choose";
  return (
    <ul role={choose ? "radiogroup" : undefined} aria-label={choose ? t("editor.labEnv.image.title") : undefined} className={cn("m-0 grid list-none gap-2.5 p-0", className)}>
      {images.map((image) => {
        const on = choose && image.id === value;
        return (
          <li key={image.id} className="flex">
            <button
              type="button"
              role={choose ? "radio" : undefined}
              aria-checked={choose ? on : undefined}
              data-image={image.id}
              disabled={disabled}
              onClick={() => onPick(image.id)}
              className={cn("group flex w-full gap-3 rounded-md border bg-surface p-3 text-left transition-[border-color,box-shadow] duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:opacity-55", on ? "border-brand ring-1 ring-brand" : "border-line hover:border-line-strong hover:shadow-sm", choose ? "items-center" : "flex-col")}
            >
              <span className="flex items-start gap-3">
                <ImageIcon id={image.id} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold leading-snug">{image.label}</span>
                  <span className="block text-xs text-fg-subtle">{machineLine(t, image)}</span>
                </span>
                {on ? <span aria-hidden className="grid size-5 shrink-0 place-items-center rounded-full bg-brand text-on-brand [&_svg]:size-3"><Check strokeWidth={3} /></span> : null}
              </span>
              {choose ? null : (
                <>
                  <Tools image={image} />
                  <span className="text-xs leading-snug text-fg-subtle">{t("editor.labEnv.image.egressShort", { hosts: ["apt", ...image.egress.filter((h) => !h.includes("ubuntu.com"))].slice(0, 3).join(", ") })}</span>
                  <span className="mt-auto inline-flex items-center gap-1 text-xs font-semibold text-brand opacity-70 transition-opacity duration-fast group-hover:opacity-100 group-focus-visible:opacity-100">{t("editor.labEnv.image.use")}<ArrowRight aria-hidden className="size-3.5" /></span>
                </>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** The chosen image's tools, under the radio group. */
export function ImageDetail({ image }: { image: LabEnvironmentImage | undefined }) {
  const { t } = useTranslation("studio");
  if (!image) return null;
  return (
    <div className="grid gap-1.5">
      <Tools image={image} />
      <p className="m-0 text-xs leading-snug text-fg-subtle">{t("editor.labEnv.image.egress", { hosts: image.egress.slice(0, 4).join(", ") })}</p>
    </div>
  );
}
