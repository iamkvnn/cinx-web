import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, CloudSun, Moon, Search, Sun, Sunrise, Sunset } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { FeaturedApi } from "@/shared/api/endpoints/featured-api";
import { formatNumber } from "@/shared/i18n";
import { useSkySnapshot, type SkyClock } from "./sky/clock";

const GREETING_ICON = { night: Moon, dawn: Sunrise, dusk: Sunset, morning: Sun, noon: Sun, afternoon: CloudSun } as const;

/**
 * The hero over the hill: copy, the sign-up call, search and proof on the left (on a wash that follows the sky's
 * palette), the clock chip. The hill and the learner are drawn by the stage behind.
 */
export function HeroSky({ clock }: { clock: SkyClock }) {
  const { t } = useTranslation("home");
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const { greeting, time } = useSkySnapshot(clock);
  const GreetingIcon = GREETING_ICON[greeting];
  const stats = useQuery({
    queryKey: ["home", "public-stats"],
    queryFn: async () => (await FeaturedApi.getPublicStats()).data,
    retry: false,
    staleTime: 10 * 60 * 1000,
  });

  function search(event: FormEvent) {
    event.preventDefault();
    const q = query.trim();
    if (q) void navigate(`/courses?query=${encodeURIComponent(q)}`);
  }

  return (
    <section className="ld-hero">
      <div className="ld-hero-copy">
        <span className="ld-eyebrow"><b>{t("hero.eyebrowTag")}</b>{t("hero.eyebrow")}</span>
        <h1 className="ld-title">
          {t("hero.titleBefore")}<em>{t("hero.titleEmphasis")}</em>{t("hero.titleAfter")}
        </h1>
        <p className="ld-lead">{t("hero.lead")}</p>
        <Link to="/register" className="ld-btn is-pop is-lg tactile ld-hero-cta">{t("hero.cta")}</Link>
        <form onSubmit={search} role="search" className="ld-search">
          <label>
            <Search aria-hidden className="size-5 text-brand" />
            <span className="sr-only">{t("hero.searchPlaceholder")}</span>
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("hero.searchPlaceholder")} />
          </label>
          <button type="submit" className="tactile">{t("hero.searchButton")}</button>
        </form>
        {stats.data && stats.data.learnerCount > 0 && stats.data.instructorCount > 0 ? (
          <p className="ld-proof max-sm:flex max-sm:flex-wrap max-sm:gap-x-1 max-sm:gap-y-1">
            <Trans t={t} i18nKey="hero.proof" values={{ learners: formatNumber(stats.data.learnerCount), instructors: formatNumber(stats.data.instructorCount) }} components={{ b: <b /> }} />
          </p>
        ) : null}
        <span className="ld-clock">{time} · <GreetingIcon aria-hidden className="size-4" />{t(`sky.greeting.${greeting}`)}</span>
      </div>
      <span className="ld-hint"><ChevronDown aria-hidden className="size-4" />{t("sky.hint")}</span>
    </section>
  );
}
