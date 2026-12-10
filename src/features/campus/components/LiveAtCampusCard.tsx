import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Tent } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { useCampusLobby } from "../api/queries";
import { untilLabel } from "../lib/time";
import { FaceStack } from "./bits";
import { facesFor } from "../lib/answers";
import "../campus.css";

/** "Đang diễn ra ở Campus" for the side of "Học tập của tôi": the live event you may join, or who is there now. */
export function LiveAtCampusCard() {
  const { t } = useTranslation("campus");
  const { presence, events } = useCampusLobby();
  const live = (events.data ?? []).find((e) => e.live && e.canEnter);
  const online = (presence.data?.plaza ?? []).reduce((n, c) => n + c.online, 0);
  if (presence.isPending || presence.isError || (!live && !online)) return null;
  return (
    <section className="relative overflow-hidden rounded-xl bg-ink p-4 text-white shadow-md">
      <span aria-hidden className="absolute -right-8 -top-10 size-36 rounded-full bg-brand/50 blur-2xl" />
      <header className="relative flex items-center gap-2">
        <span className="grid size-8 place-items-center rounded-md bg-white/10"><Tent aria-hidden className="size-4" /></span>
        <b className="text-xs font-bold uppercase tracking-wide text-white/80">{t("card.title")}</b>
        <span className="campus-live-dot ml-auto size-2 rounded-full bg-pop text-pop" />
      </header>
      {live ? (
        <>
          <p className="relative m-0 mt-3 line-clamp-2 text-base font-extrabold leading-snug">{live.title}</p>
          <p className="relative m-0 mt-1 text-xs text-white/70">{live.zoneTitle} · {untilLabel(t, live.startsAt, live.endsAt)}</p>
        </>
      ) : null}
      <div className="relative mt-3 flex items-center gap-2">
        <FaceStack people={facesFor(live?.id ?? "plaza", 4)} />
        <span className="text-xs text-white/75">{t("card.people", { count: online })}</span>
        <Button asChild size="sm" variant="tactile" className="ml-auto bg-pop text-on-pop hover:bg-pop">
          <Link to={live ? `/campus?zone=${live.zoneId}` : "/campus"}>{t("card.cta")}</Link>
        </Button>
      </div>
    </section>
  );
}
