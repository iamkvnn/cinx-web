import { useState } from "react";
import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { GraduationCap, Pause, Play, Star } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FeaturedApi } from "@/shared/api/endpoints/featured-api";
import { formatNumber } from "@/shared/i18n";
import type { FeaturedReview } from "@/shared/types/featured";
import { useReducedMotion } from "@/shared/lib/use-reduced-motion";
import { cn } from "@/shared/lib/utils";

const COLOURS = ["#4338ca", "#15803d", "#b45309", "#be185d", "#0369a1"];

function Face({ review, big }: { review: FeaturedReview; big?: boolean }) {
  const name = review.user?.name ?? "";
  if (review.user?.avatarUrl) return <img src={review.user.avatarUrl} alt="" className={cn("ld-face", big && "is-big")} />;
  return <span aria-hidden className={cn("ld-face is-initial", big && "is-big")} style={{ background: COLOURS[name.length % COLOURS.length] }}>{name.trim().split(/\s+/).pop()?.[0] ?? "?"}</span>;
}

function Stars({ rating }: { rating: number | null }) {
  const n = Math.round(rating ?? 5);
  return <span className="ld-stars" aria-label={`${n}/5`}>{Array.from({ length: 5 }, (_, i) => <Star key={i} aria-hidden className={cn("size-4", i < n ? "fill-star text-star" : "text-line-strong")} />)}</span>;
}

function Card({ review }: { review: FeaturedReview }) {
  return (
    <figure className="ld-rv">
      <Stars rating={review.rating} />
      <blockquote>{review.content}</blockquote>
      <figcaption><Face review={review} /><span><b>{review.user?.name}</b>{review.course ? <small>{review.course.title}</small> : null}</span></figcaption>
    </figure>
  );
}

/**
 * "Học viên nói gì về cinx": one large quote, two rows drifting the opposite ways, and the real numbers. The rows
 * pause on hover, on focus and with their pause button (WCAG 2.2.2), and stand still under reduced motion.
 */
export function ReviewWall({ still }: { still: boolean }) {
  const { t } = useTranslation(["home", "common"]);
  const reduced = useReducedMotion();
  const frozen = still || reduced;
  const [paused, setPaused] = useState(false);
  const reviews = useQuery({
    queryKey: ["home", "featured-reviews"],
    queryFn: async () => (await FeaturedApi.getFeaturedReviews()).data ?? [],
    retry: false,
  });
  const stats = useQuery({
    queryKey: ["home", "public-stats"],
    queryFn: async () => (await FeaturedApi.getPublicStats()).data,
    retry: false,
    staleTime: 10 * 60 * 1000,
  });
  const list = (reviews.data ?? []).filter((r) => r.content?.trim());
  if (list.length < 3) return null;
  const [top, ...others] = list;
  const half = Math.ceil(others.length / 2);
  const rows = [others.slice(0, half), others.slice(half)].filter((r) => r.length);

  return (
    <section className="ld-reviews">
      <div className="ld-wrap">
        <div className="ld-head is-center"><h3>{t("reviews2.title")}</h3></div>
        <figure className="ld-quote">
          <Face review={top} big />
          <div>
            <blockquote>{top.content}</blockquote>
            <figcaption>
              <b>{top.user?.name}</b>
              <Stars rating={top.rating} />
              {top.course ? <Link to={`/courses/${top.course.id}`}><GraduationCap aria-hidden className="size-4" />{top.course.title}</Link> : null}
            </figcaption>
          </div>
        </figure>
      </div>
      <div className={cn("ld-wall", frozen && "is-still", paused && "is-paused")}>
        {rows.map((row, i) => (
          <div key={i} className={cn("ld-row", i % 2 && "is-rev")}>
            {row.map((r) => <Card key={r.id} review={r} />)}
            {/* the second copy makes the loop seamless; screen readers read the first only */}
            {frozen ? null : row.map((r) => <div key={`${r.id}-again`} aria-hidden><Card review={r} /></div>)}
          </div>
        ))}
      </div>
      {frozen ? null : (
        <div className="ld-wall-ctrl">
          <button type="button" aria-pressed={paused} onClick={() => setPaused((p) => !p)}>
            {paused ? <Play aria-hidden className="size-4" /> : <Pause aria-hidden className="size-4" />}
            {t("common:motion.pause")}
          </button>
        </div>
      )}
      {stats.data ? (
        <div className="ld-wrap">
          <div className="ld-numbers">
            <span><b>{formatNumber(stats.data.learnerCount)}</b>{t("reviews2.learners")}</span>
            <span><b>{formatNumber(stats.data.instructorCount)}</b>{t("reviews2.instructors")}</span>
            <span><b>{formatNumber(stats.data.courseCount)}</b>{t("reviews2.courses")}</span>
          </div>
        </div>
      ) : null}
    </section>
  );
}
