import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Award, Loader2, Star } from "lucide-react";
import { useTranslation } from "react-i18next";
import { CourseDialog } from "@/features/catalog/components/course/CourseDialog";
import { applyForCertificateAction } from "@/features/learning/api/learning";
import { toApiError } from "@/shared/api/errors";
import { ReviewApi } from "@/shared/api/endpoints/social-api";
import { previewProposal } from "@/shared/config/preview";
import { useDecorativeMotionOff } from "@/shared/lib/use-decorative-motion-off";
import { cn } from "@/shared/lib/utils";
import { useToastStore } from "@/shared/stores/toast-store";
import type { CertificateRequestResponse } from "@/shared/types";
import type { FinishedBurst } from "./finished/bursts";
import { useFinishedMoment } from "./finished/store";

/** How long the burst's layers stay before they are taken down. */
const BURST_MS = 5200;

interface CourseFinishedDialogProps {
  courseId: string;
  courseTitle: string;
  total: number;
  hasCertificate: boolean;
  /** Every item completed and passed: the backend's rule for a certificate request */
  passed: boolean;
  certificate: CertificateRequestResponse | null;
  onClose: () => void;
  onCertificate: (request: CertificateRequestResponse | undefined) => void;
}

/**
 * At 100% (operator: "Khi xong 100%"): congratulations, the certificate request, and the review invite. When the
 * finished moment's stage is ready (`FinishedStage`, armed on the last lesson) it opens compact while the owl brings and
 * stamps the certificate, then grows; with effects off, or no stage, it opens at rest.
 */
export function CourseFinishedDialog({ courseId, courseTitle, total, hasCertificate, passed, certificate, onClose, onCertificate }: CourseFinishedDialogProps) {
  const { t } = useTranslation("player");
  const addToast = useToastStore((s) => s.addToast);
  const [rating, setRating] = useState(5);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<"cert" | "review" | null>(null);
  const [reviewed, setReviewed] = useState(false);
  const still = useDecorativeMotionOff();
  const [animate] = useState(() => !still && useFinishedMoment.getState().ready);
  const phase = useFinishedMoment((s) => s.phase);
  const slotRef = useRef<HTMLDivElement>(null);
  const iconRef = useRef<HTMLSpanElement>(null);
  const hit = useFinishedMoment((s) => s.hit);
  // C1 or C3 at random; the preview pins one (routes player-finished-caps, player-finished-fireworks)
  const [burst] = useState<FinishedBurst>(() => (previewProposal("burst-caps") ? "caps" : previewProposal("burst-fireworks") ? "fireworks" : Math.random() < 0.5 ? "caps" : "fireworks"));
  const [fired, setFired] = useState(false);
  // the burst goes off once: when the stamp lands, or as the dialog opens at rest
  if (!fired && !still && (!animate || hit)) setFired(true);

  useEffect(() => {
    const slot = slotRef.current, dialog = slot?.closest<HTMLElement>('[role="dialog"]');
    if (!animate || !slot || !dialog) return;
    useFinishedMoment.getState().start({ dialog, slot, icon: iconRef.current });
    return () => useFinishedMoment.getState().stop();
  }, [animate]);

  useEffect(() => {
    const dialog = slotRef.current?.closest<HTMLElement>('[role="dialog"]'), host = dialog?.parentElement;
    if (!fired || !dialog || !host) return;
    // the overflow layer loads with the first burst
    let stop = () => {}, cancelled = false;
    void Promise.all([import("@/shared/ui/overflow/stage"), import("./finished/bursts")]).then(([{ openStage }, bursts]) => {
      if (cancelled) return;
      const front = openStage(), behind = openStage({ host, behind: true });
      if (burst === "caps") bursts.playCaps(front, behind, dialog);
      else void bursts.playFireworks(front, behind, dialog);
      const end = window.setTimeout(() => { front.close(); behind.close(); }, BURST_MS);
      stop = () => { window.clearTimeout(end); front.close(); behind.close(); };
    });
    return () => { cancelled = true; stop(); };
  }, [fired, burst]);

  const compact = animate && phase !== "grow" && phase !== "done";
  const sealed = !animate || phase === "done";

  async function requestCertificate() {
    setBusy("cert");
    const res = await applyForCertificateAction(courseId);
    setBusy(null);
    if (!res.success) { addToast(t("finished.certFailed"), "error"); return; }
    onCertificate(res.data);
  }

  async function sendReview() {
    setBusy("review");
    try {
      await ReviewApi.createReview({ courseId, rating, content: text.trim() });
      addToast(t("finished.thanks"), "success");
      onClose();
    } catch (error) {
      // one review per learner: an existing one just hides the invite
      if (toApiError(error)?.status === 409) setReviewed(true);
      else addToast(t("finished.reviewFailed"), "error");
    } finally {
      setBusy(null);
    }
  }

  const certLabel = certificate?.status === "APPROVED" ? t("finished.certApproved") : certificate?.id ? t("finished.certSent") : null;

  return (
    <CourseDialog labelledBy="finished-title" onClose={onClose} className="w-[min(520px,calc(100vw-32px))] rounded-[26px] bg-surface p-7 text-center text-fg">
      <div className="flex flex-col items-center gap-2">
        {hasCertificate ? (
          // the certificate: drawn by the stage's canvas over this slot during the moment, a still otherwise
          <div ref={slotRef} className="relative h-33 w-65 max-w-full">
            {animate ? null : <img src="/rive/certificate-done.png" alt="" className="size-full" />}
          </div>
        ) : (
          <span ref={slotRef} className="mb-2 grid size-[84px] place-items-center rounded-full bg-pop text-on-pop shadow-[0_6px_0_var(--color-pop-depth),0_0_0_10px_var(--color-pop-subtle)]">
            <Award aria-hidden className="size-10" />
          </span>
        )}
        <div className={cn("finished-grow w-full", compact && "is-compact")}>
          <div className="flex flex-col items-center gap-2">
            <small className="finished-rise text-[11.5px] font-extrabold tracking-[.05em] text-ok-strong">{t("finished.done", { n: total })}</small>
            <h2 id="finished-title" style={{ "--d": 1 } as CSSProperties} className="finished-rise m-0 text-2xl font-extrabold leading-tight">{t("finished.title")}</h2>
            <p style={{ "--d": 2 } as CSSProperties} className="finished-rise m-0 text-sm font-semibold text-fg-muted">{courseTitle}</p>

            {hasCertificate ? (
              <div className="mt-2.5 flex w-full flex-wrap items-center gap-3 rounded-2xl bg-ink p-3 text-left text-white">
                <span ref={iconRef} className="relative grid size-10 shrink-0 place-items-center rounded-xl bg-white/10 text-pop">
                  {sealed ? null : <Award aria-hidden className="size-5" />}
                  <img src="/rive/certificate-seal.png" alt="" className={cn("finished-seal absolute size-8.5", !sealed && "is-off")} />
                </span>
                <span className="min-w-0 flex-1 basis-40">
                  <b className="block text-[14.5px] font-extrabold">{t("finished.cert")}</b>
                  <small className="text-xs font-semibold text-white/65">{passed ? t("finished.certText") : t("finished.certNotPassed")}</small>
                </span>
                {certLabel ? (
                  <span className="rounded-xl bg-white/10 px-3 py-2 text-xs font-extrabold text-pop">{certLabel}</span>
                ) : (
                  <button type="button" disabled={!passed || busy === "cert"} onClick={() => void requestCertificate()}
                    className={cn("inline-flex h-10 items-center gap-1.5 rounded-xl bg-pop px-3.5 max-sm:w-full max-sm:justify-center text-[13.5px] font-extrabold text-on-pop shadow-[0_3px_0_var(--color-pop-depth)] disabled:opacity-50", animate && phase === "done" && "finished-glow")}>
                    {busy === "cert" ? <Loader2 aria-hidden className="size-4 animate-spin" /> : null}{t("finished.certGet")}
                  </button>
                )}
              </div>
            ) : null}

            {!reviewed ? (
              <div className="mt-1.5 flex w-full flex-col gap-2 rounded-2xl p-3.5 text-left shadow-[0_0_0_1px_var(--color-line)]">
                <b className="text-[14.5px] font-extrabold">{t("finished.review")}</b>
                <div role="radiogroup" className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n}/5`} onClick={() => setRating(n)}>
                      <Star aria-hidden className={cn("size-7", n <= rating ? "fill-star text-star" : "text-line-strong")} />
                    </button>
                  ))}
                </div>
                <textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder={t("finished.reviewPlaceholder")} aria-label={t("finished.reviewPlaceholder")} aria-describedby="finished-review-min"
                  className="resize-none rounded-xl border-0 bg-canvas px-3 py-2.5 text-sm font-medium shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] outline-none" />
                {text.trim().length < 10 ? <small id="finished-review-min" className="text-xs font-semibold text-fg-subtle">{t("finished.reviewMin", { n: 10 - text.trim().length })}</small> : null}
              </div>
            ) : null}

            <div className="mt-2 flex w-full justify-end gap-2.5">
              <button type="button" onClick={onClose} className="inline-flex h-11 items-center rounded-[14px] bg-surface px-4 text-sm font-bold shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:bg-soft">
                {reviewed ? t("finished.close") : t("finished.later")}
              </button>
              {!reviewed ? (
                <button type="button" disabled={busy === "review" || text.trim().length < 10} onClick={() => void sendReview()} className="tactile inline-flex h-11 items-center gap-1.5 rounded-[14px] bg-brand px-4 text-sm font-extrabold text-on-brand hover:bg-brand-hover disabled:opacity-60">
                  {busy === "review" ? <Loader2 aria-hidden className="size-4 animate-spin" /> : null}{t("finished.send")}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </CourseDialog>
  );
}
