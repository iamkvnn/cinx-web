import type { PointerEvent } from "react";
import { Camera, Flame } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useMyOwlOutfit } from "@/features/owl";
import { useReducedMotion } from "@/shared/lib/use-reduced-motion";
import { Avatar } from "@/shared/ui/Avatar";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { OwlAvatar } from "@/shared/ui/learn/OwlAvatar";
import { Tooltip } from "@/shared/ui/Tooltip";
import { monthYear } from "../lib/profile-data";
import { photoOf, type ProfileFrameData } from "../lib/frame-data";
import "../profile.css";
import { CardRecord } from "./CardRecord";

interface StudentCardProps {
  data: ProfileFrameData;
  /** the form's draft, so the card shows an edit before it is saved */
  draft?: { name: string; bio: string; photo: string | null; dirty: boolean } | null;
  onPickPhoto: () => void;
  onOwl: () => void;
}

/**
 * The profile's signature: the learner's card, a printed membership card with the learner's photo, the owl they
 * dressed, the year stamp and the record of seals. Light follows the pointer; the card never moves.
 */
export function StudentCard({ data, draft, onPickPhoto, onOwl }: StudentCardProps) {
  const { t } = useTranslation("profile");
  const outfit = useMyOwlOutfit();
  const reduced = useReducedMotion();
  const { me } = data;
  const name = (draft ? draft.name : me.name)?.trim() || me.email || "";
  const bio = draft ? draft.bio : me.bio ?? "";
  const since = monthYear(me.createdAt);
  const year = me.createdAt ? new Date(me.createdAt).getFullYear() : null;

  function light(event: PointerEvent<HTMLElement>) {
    if (reduced || event.pointerType !== "mouse") return;
    const box = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--mx", `${event.clientX - box.left}px`);
    event.currentTarget.style.setProperty("--my", `${event.clientY - box.top}px`);
  }

  return (
    <section aria-label={t("v2.card.eyebrow")} onPointerMove={light} className="group/card relative isolate overflow-hidden rounded-xl bg-surface p-5 shadow-md">
      <div aria-hidden className="absolute inset-0 bg-linear-to-br from-brand-subtle via-surface to-pop-subtle" />
      <div aria-hidden className="pf-print absolute inset-0" />
      <div aria-hidden className="pf-sheen absolute inset-0 opacity-0 group-hover/card:opacity-100" />
      {year ? (
        <svg aria-hidden viewBox="0 0 120 120" className="pf-stamp absolute -right-20 top-28 size-32 -rotate-12 opacity-40">
          <defs><path id="pf-stamp-ring" d="M60 60 m-44 0 a44 44 0 1 1 88 0 a44 44 0 1 1 -88 0" /></defs>
          <circle cx="60" cy="60" r="56" fill="none" stroke="currentColor" strokeWidth="2.5" />
          <circle cx="60" cy="60" r="33" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <text fill="currentColor" fontSize="11" fontWeight="800" letterSpacing="2"><textPath href="#pf-stamp-ring">{t("v2.card.stamp", { year })}</textPath></text>
          <text x="60" y="66" textAnchor="middle" fill="currentColor" fontSize="18" fontWeight="800">{year}</text>
        </svg>
      ) : null}

      <div className="relative">
        <div className="flex h-6 items-center gap-2 pr-16">
          <small className="text-xs font-extrabold uppercase tracking-wider text-brand">{t("v2.card.eyebrow")}</small>
          {draft?.dirty ? <Badge tone="warn" size="sm">{t("v2.card.unsaved")}</Badge> : null}
        </div>
        <Tooltip content={t("v2.card.owl")}>
          <button type="button" aria-label={t("v2.card.owl")} onClick={onOwl} className="absolute -right-2 -top-3 rounded-full outline-none transition-colors duration-fast ease-standard hover:bg-surface/70 focus-visible:ring-2 focus-visible:ring-brand/40">
            <OwlAvatar size={64} outfit={outfit} />
          </button>
        </Tooltip>

        <div className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4">
          <span className="relative">
            <Avatar name={name || "cinx"} src={photoOf(me, draft?.photo)} size="lg" className="size-20 text-2xl shadow-sm ring-4 ring-surface" />
            <Tooltip content={t("identity.changePhoto")}>
              <Button variant="secondary" size="iconSm" aria-label={t("identity.changePhoto")} onClick={onPickPhoto} className="absolute -bottom-1 -left-1 rounded-full shadow-md">
                <Camera aria-hidden />
              </Button>
            </Tooltip>
            {data.streak ? (
              <span className="absolute -bottom-1.5 -right-2 inline-flex h-6 items-center gap-0.5 rounded-full bg-surface pl-1.5 pr-2 text-xs font-extrabold tabular-nums text-warn-strong shadow-sm" title={t("v2.card.streak", { n: data.streak })}>
                <Flame aria-hidden className="size-3.5 text-warn" />{data.streak}
              </span>
            ) : null}
          </span>
          <div className="min-w-0">
            <h2 className="m-0 truncate text-xl font-extrabold leading-tight tracking-tight text-fg">{name}</h2>
            {since ? <p className="m-0 mt-1 text-sm font-semibold text-fg-muted">{t("v2.card.since", { date: since })}</p> : null}
          </div>
        </div>

        <p className="m-0 mt-4 line-clamp-3 text-sm leading-relaxed text-fg-muted">{bio || t("v2.card.noBio")}</p>

        <CardRecord data={data} />
      </div>
    </section>
  );
}
