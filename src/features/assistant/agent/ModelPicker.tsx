import { useRef, type RefObject } from "react";
import { Link } from "react-router";
import { ChevronDown, KeyRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { AssistantModel, AssistantModels } from "@/shared/types";
import { Button } from "@/shared/ui/Button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/shared/ui/DropdownMenu";
import { Tooltip } from "@/shared/ui/Tooltip";

/** Where a learner stores their own keys (profile tab `assistant-models`). */
export const MODEL_KEYS_PATH = "/user-profile?tab=assistant-models";

const GROUP = "m-0 px-2 pb-1 pt-1.5 text-xs font-semibold text-fg-subtle";

interface ModelPickerProps {
  models: AssistantModels;
  /** The ref the next message runs on. */
  value: string;
  onChange: (ref: string) => void;
  /** Where focus goes after a pick: the next step is typing. */
  composer: RefObject<HTMLTextAreaElement | null>;
  /** The reasoning level picked for the next message; null keeps the model's own. */
  effort: string | null;
  onEffort: (level: string) => void;
}

/**
 * The model of the next message, beside "@" in the composer row: Tự động, Cinx's models (with what they cost in
 * credits) and the learner's own-key models (no credits). The trigger truncates so a narrow column never wraps the row.
 */
export function ModelPicker({ models, value, onChange, composer, effort, onEffort }: ModelPickerProps) {
  const { t, i18n } = useTranslation("assistant");
  const trigger = useRef<HTMLButtonElement>(null);
  const picked = useRef(false);
  const nameOf = (m: AssistantModel) => (m.ref === "auto" ? t("models.auto") : (m.label ?? m.ref));
  const number = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 2 });

  const auto = models.items.find((m) => m.ref === "auto") ?? models.items[0];
  const platform = models.items.filter((m) => m.ref.startsWith("platform:"));
  const own = models.items.filter((m) => m.source === "own_key");
  // the user's own models, under the provider whose key runs them
  const ownByProvider = [...new Set(own.map((m) => m.provider ?? "openai_compatible"))].map((p) => ({ provider: p, items: own.filter((m) => (m.provider ?? "openai_compatible") === p) }));
  // a conversation still set to a model that is gone (key refused or removed): shown as such until the learner picks
  const current = models.items.find((m) => m.ref === value) ?? (value === "auto" ? auto : undefined);
  const level = current?.efforts?.length ? (effort && current.efforts.includes(effort) ? effort : current.effort) : undefined;
  const name = current ? nameOf(current) + (level && effort ? ` · ${t(`models.effort.${level}`)}` : "") : t("models.gone");

  const item = (m: AssistantModel, hint?: string) => (
    <DropdownMenuRadioItem key={m.ref} value={m.ref} className="py-1.5 pr-2">
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-xs font-semibold">{nameOf(m)}</span>
        {hint ? <span className="truncate text-xs text-fg-subtle">{hint}</span> : null}
      </span>
    </DropdownMenuRadioItem>
  );

  return (
    <DropdownMenu>
      <Tooltip content={t("models.tip")}>
        <DropdownMenuTrigger asChild>
          <Button ref={trigger} type="button" variant="ghost" size="sm" aria-label={t("models.label", { model: name })} className="h-7 min-w-0 max-w-28 shrink gap-1 px-1.5 text-xs font-semibold text-fg-subtle [&_svg]:size-3.5">
            {current?.source === "own_key" ? <KeyRound aria-hidden className="shrink-0 text-ai" /> : null}
            {current ? null : <KeyRound aria-hidden className="shrink-0 text-bad" />}
            <span className="truncate">{name}</span>
            <ChevronDown aria-hidden className="shrink-0" />
          </Button>
        </DropdownMenuTrigger>
      </Tooltip>
      <DropdownMenuContent
        align="end"
        side="top"
        className="min-w-56 max-w-72 p-1"
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          (picked.current ? composer.current : trigger.current)?.focus({ preventScroll: true });
          picked.current = false;
        }}
      >
        <DropdownMenuRadioGroup value={current?.ref ?? ""} onValueChange={(ref) => { picked.current = true; onChange(ref); }}>
          {auto ? item(auto) : null}
          {platform.length ? (
            <DropdownMenuGroup aria-label={t("models.platform")}>
              <DropdownMenuSeparator />
              <p aria-hidden className={GROUP}>{t("models.platform")}</p>
              {platform.map((m) => item(m, [m.provider ? t(`models.provider.${m.provider}`) : null, m.weights ? t("models.weight", { n: number.format(m.weights.output) }) : null].filter(Boolean).join(" · ") || undefined))}
            </DropdownMenuGroup>
          ) : null}
          {ownByProvider.map((g) => (
            <DropdownMenuGroup key={g.provider} aria-label={t("models.ownOf", { provider: t(`models.provider.${g.provider}`) })}>
              <DropdownMenuSeparator />
              <p aria-hidden className={GROUP}>{t("models.ownOf", { provider: t(`models.provider.${g.provider}`) })}</p>
              {g.items.map((m) => item(m, t("models.noCredit")))}
            </DropdownMenuGroup>
          ))}
        </DropdownMenuRadioGroup>
        {current?.efforts?.length ? (
          <>
            <DropdownMenuSeparator />
            <p aria-hidden className={GROUP}>{t("models.effort.title")}</p>
            <DropdownMenuRadioGroup value={level ?? ""} onValueChange={onEffort}>
              {current.efforts.map((e) => (
                <DropdownMenuRadioItem key={e} value={e} className="py-1.5 pr-2"><span className="text-xs font-semibold">{t(`models.effort.${e}`)}</span></DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </>
        ) : null}
        {own.length === 0 && models.keysAvailable ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild className="px-2 py-1.5 text-xs font-semibold [&_svg]:size-3.5 [&_svg]:text-fg-subtle">
              <Link to={MODEL_KEYS_PATH} onClick={() => { picked.current = false; }}><KeyRound aria-hidden />{t("models.useOwn")}</Link>
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
