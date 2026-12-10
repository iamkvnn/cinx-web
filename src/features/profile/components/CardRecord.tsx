import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { previewProposal } from "@/shared/config/preview";
import { cn } from "@/shared/lib/utils";
import type { MyCourse } from "@/shared/types/my-learning";
import type { ProfileFrameData } from "../lib/frame-data";

type StampKey = "hours" | "done" | "certs";

const SEEN = (userId: string) => `cinx:profile-stamps:${userId}`;

/**
 * The learner card's record: three seals of one shape in the brand's two inks, each a link to its detail.
 * A seal earned since the last visit is pressed in once; an empty one is dashed and faint. Below, the newest item.
 */
export function CardRecord({ data }: { data: ProfileFrameData }) {
  const { t } = useTranslation("profile");
  const userId = data.me.userId ?? "me";
  const values: Record<StampKey, number | null> = { hours: data.totalHours, done: data.done, certs: data.certs };
  const [fresh] = useState<StampKey[]>(() => freshStamps(userId, values));
  const newest = newestItem(data.courses);

  // remember what was shown, so the press plays once per new achievement
  useEffect(() => {
    if (values.hours == null || values.done == null || values.certs == null) return;
    try { localStorage.setItem(SEEN(userId), JSON.stringify(values)); } catch { /* storage may be off */ }
  });

  const stamps: { key: StampKey; label: string; to: string; ink: "brand" | "pop"; tilt: string }[] = [
    { key: "hours", label: t("v2.card.hours"), to: "/my-learning?view=achievements", ink: "brand", tilt: "sm:-rotate-3" },
    { key: "done", label: t("v2.card.done"), to: "/my-learning?view=courses", ink: "pop", tilt: "sm:rotate-4" },
    { key: "certs", label: t("v2.card.certs"), to: "/my-learning?tab=certificates", ink: "brand", tilt: "sm:-rotate-4" },
  ];

  return (
    <div className="mt-4">
      <div className="grid grid-cols-3 justify-items-center gap-1">
        {stamps.map((s) => {
          const value = values[s.key];
          const empty = value === 0;
          return (
            <Link
              key={s.key}
              to={s.to}
              aria-label={empty ? `${s.label}: ${t("v2.card.none")}` : `${value ?? "—"} ${s.label}`}
              className={cn("relative grid size-24 place-content-center rounded-full text-center outline-none focus-visible:ring-2 focus-visible:ring-brand/40", empty && "opacity-30", fresh.includes(s.key) && "pf-stamp-in")}
            >
              <svg aria-hidden viewBox="0 0 100 100" className={cn("absolute inset-0 size-full", !empty && "pf-ink", s.tilt, s.ink === "brand" ? "text-brand" : "text-pop-depth")}>
                <path d={SEAL} fill="none" stroke="currentColor" strokeWidth={empty ? 2 : 3.5} strokeLinejoin="round" strokeDasharray={empty ? "5 4" : undefined} />
                <circle cx="50" cy="50" r="39" fill="none" stroke="currentColor" strokeWidth={empty ? 1 : 1.5} strokeDasharray={empty ? "3 3" : undefined} />
              </svg>
              <b className={cn("relative font-extrabold leading-none", empty ? "text-sm text-fg-muted" : "text-2xl tabular-nums", !empty && (s.ink === "brand" ? "text-brand" : "text-pop-depth"))}>
                {empty ? t("v2.card.none") : value ?? "—"}
              </b>
              <small className={cn("relative mt-1 text-xs font-bold leading-none", empty ? "text-fg-muted" : s.ink === "brand" ? "text-brand" : "text-on-pop")}>{s.label}</small>
            </Link>
          );
        })}
      </div>
      {newest ? <p className="m-0 mt-3 truncate text-center text-sm font-semibold text-fg-muted">{t("v2.card.newest", { title: newest })}</p> : null}
    </div>
  );
}

/** 18 scallops between two radii, the same seal for every stamp. */
const SEAL = `M${Array.from({ length: 36 }, (_, i) => {
  const r = i % 2 ? 42 : 47;
  const a = (i / 36) * Math.PI * 2;
  return `${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`;
}).join("L")}Z`;

/** The stamps whose number grew since the last visit on this browser; the preview's `stamp-new` presses the certificate. */
function freshStamps(userId: string, values: Record<StampKey, number | null>): StampKey[] {
  if (previewProposal("stamp-new")) return ["certs"];
  try {
    const raw = localStorage.getItem(SEEN(userId));
    if (!raw) return [];
    const seen = JSON.parse(raw) as Partial<Record<StampKey, number>>;
    return (Object.keys(values) as StampKey[]).filter((k) => (values[k] ?? 0) > (seen[k] ?? 0));
  } catch {
    return [];
  }
}

/** The newest certificate, else the course finished most recently. */
function newestItem(courses: MyCourse[]) {
  const cert = courses
    .filter((c) => c.certificate?.status === "APPROVED")
    .sort((a, b) => (b.certificate?.approvedAt ?? "").localeCompare(a.certificate?.approvedAt ?? ""))[0];
  if (cert) return cert.title;
  return courses.filter((c) => c.completed).sort((a, b) => (b.lastActivityAt ?? "").localeCompare(a.lastActivityAt ?? ""))[0]?.title ?? null;
}
