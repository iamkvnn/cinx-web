import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { gsap } from "gsap";
import { Award } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { FeaturedApi } from "@/shared/api/endpoints/featured-api";
import { formatNumber } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import type { OwlCueKind } from "@/shared/ui/learn/owl-bus";

/** Chapter 4: the certificate. A sample name types itself when the card arrives, until the visitor types their own. */
export function CertCard({ still, onCue }: { still: boolean; onCue: (kind: OwlCueKind, el: HTMLElement) => void }) {
  const { t } = useTranslation("home");
  const card = useRef<HTMLDivElement>(null);
  const sample = t("chapters.cert.sample");
  const [name, setName] = useState("");
  const [shown, setShown] = useState(still ? sample.length : 0);
  const celebrated = useRef(false);
  const own = name.trim();
  const stats = useQuery({
    queryKey: ["home", "public-stats"],
    queryFn: async () => (await FeaturedApi.getPublicStats()).data,
    retry: false,
    staleTime: 10 * 60 * 1000,
  });

  // the sample name types itself once, the first time the card is on screen
  useEffect(() => {
    const el = card.current;
    if (!el || still) return;
    let tween: gsap.core.Tween | null = null;
    const watch = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || tween) return;
      const n = { v: 0 };
      tween = gsap.to(n, { v: sample.length, duration: 1.1, delay: 0.4, ease: "none", onUpdate: () => setShown(Math.round(n.v)) });
    }, { threshold: 0.5 });
    watch.observe(el);
    return () => { watch.disconnect(); tween?.kill(); };
  }, [still, sample]);

  const onName = (value: string) => {
    setName(value);
    if (value.trim() && !celebrated.current && card.current) { celebrated.current = true; onCue("celebrate", card.current); }
  };

  return (
    <div ref={card} className="ld-card" data-perch="top">
      <span className="ld-tag"><b>4</b>{t("chapters.cert.tag")}</span>
      <h2>{t("chapters.cert.title")}</h2>
      <p className="ld-card-lead">{t("chapters.cert.lead")}</p>
      <div className="ld-cert">
        <div className="ld-cert-k">{t("chapters.cert.eyebrow")}</div>
        <div className={cn("ld-cert-who", !own && "is-sample")}>{own || sample.slice(0, shown)}</div>
        <div className="ld-cert-line" />
        <div className="ld-cert-what">{t("chapters.cert.path")}</div>
        <div className="ld-cert-meta">{t("chapters.cert.meta")}</div>
        <div aria-hidden className="ld-cert-seal"><Award /></div>
      </div>
      <label className="ld-name">
        <span className="sr-only">{t("chapters.cert.input")}</span>
        <input value={name} maxLength={32} autoComplete="off" placeholder={t("chapters.cert.input")} onChange={(e) => onName(e.target.value)} />
      </label>
      <div className="ld-foot">
        {stats.data ? (
          <span className="ld-proofline">
            <span aria-hidden className="ld-faces">{[1, 2, 3].map((i) => <img key={i} src={`/landing/scenes/learner-${i}.webp`} alt="" />)}</span>
            <span><Trans t={t} i18nKey="chapters.cert.proof" values={{ learners: formatNumber(stats.data.learnerCount), instructors: formatNumber(stats.data.instructorCount) }} components={{ b: <b /> }} /></span>
          </span>
        ) : <span />}
        <Link to="/register" className="ld-btn is-pop tactile">{t("chapters.cert.cta")}</Link>
      </div>
    </div>
  );
}
