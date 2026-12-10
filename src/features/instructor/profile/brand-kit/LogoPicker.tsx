import { useId, useRef } from "react";
import { ImagePlus, LoaderCircle, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { IconButton, InfoTip } from "@/features/instructor/editor/ui/Tip";
import { btn } from "@/features/instructor/ui/classes";
import { cn } from "@/shared/lib/utils";
import type { FileProblem } from "./logo";
import { labelClass } from "./ui";

interface LogoPickerProps {
  /** which background the logo is for */
  tone: "light" | "dark";
  /** the URL of the chosen logo, if any */
  src: string | null;
  busy: boolean;
  error?: FileProblem | "upload";
  disabled?: boolean;
  onPick: (file: File) => void;
  onClear: () => void;
}

/** A logo for one background: a tile drawn on that background, a button to choose or replace it, and a remove icon. */
export function LogoPicker({ tone, src, busy, error, disabled, onPick, onClear }: LogoPickerProps) {
  const { t } = useTranslation("studio");
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const label = t(`brandKit.logo.${tone}`);
  return (
    <div className="grid min-w-0 content-start gap-1.5">
      <div className="flex min-h-5 items-center gap-1">
        <span id={`${id}-l`} className={labelClass}>{label}</span>
        <InfoTip text={t("brandKit.logo.info")} label={label} />
      </div>
      <div className={cn("relative grid h-20 place-items-center overflow-hidden rounded-xl ring-1 ring-inset ring-line-strong", tone === "dark" ? "bg-ink" : "bg-surface", !src && "border border-dashed border-line-strong ring-0")}>
        {src ? <img alt="" src={src} className="max-h-14 max-w-[80%] object-contain" /> : <ImagePlus aria-hidden className={cn("size-5", tone === "dark" ? "text-white/60" : "text-fg-subtle")} />}
        {busy ? <span className="absolute inset-0 grid place-items-center bg-surface/70"><LoaderCircle aria-hidden className="size-5 animate-spin text-brand" /></span> : null}
      </div>
      <div className="flex items-center gap-1.5">
        <input ref={input} id={id} type="file" accept="image/png,image/jpeg,image/svg+xml,.svg" aria-labelledby={`${id}-l`} className="sr-only" tabIndex={-1} disabled={disabled || busy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) onPick(file);
          }} />
        <button type="button" disabled={disabled || busy} onClick={() => input.current?.click()} aria-describedby={error ? `${id}-e` : undefined} className={btn("ghost", "sm", "flex-1")}>
          {src ? t("brandKit.logo.replace") : t("brandKit.logo.choose")}
        </button>
        {src ? <IconButton label={t("brandKit.logo.remove", { which: label })} icon={Trash2} tone="bad" disabled={disabled || busy} onClick={onClear} /> : null}
      </div>
      {error ? <p id={`${id}-e`} role="alert" className="m-0 text-xs font-medium leading-snug text-bad-strong">{t(`brandKit.logo.error.${error}`)}</p> : null}
    </div>
  );
}
