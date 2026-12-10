import { useRef, useState, type ReactNode } from "react";
import { ArrowRight, Award, ChevronLeft, ChevronRight, CircleX, Hourglass } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import type { MyCourse } from "@/shared/types/my-learning";
import { nextCertificate, useReapplyCertificate } from "../../lib/my-learning-data";
import { CertificatePaper } from "./CertificatePaper";
import { CertificateRequestRow } from "./CertificateRequestRow";
import { NextCertificateFrame } from "./NextCertificateFrame";

/** Issued certificates newest first (or in the given order), and requests (refused first, then pending). */
function split(courses: MyCourse[], order: "issued" | "given" = "issued") {
  const approved = courses.filter((c) => c.certificate?.status === "APPROVED");
  const issued = order === "given" ? approved
    : approved.sort((a, b) => (b.certificate?.approvedAt ?? "").localeCompare(a.certificate?.approvedAt ?? ""));
  const requests = courses
    .filter((c) => c.certificate?.status === "PENDING" || c.certificate?.status === "REJECTED")
    .sort((a, b) => Number(b.certificate?.status === "REJECTED") - Number(a.certificate?.status === "REJECTED"));
  return { issued, requests };
}

function Requests({ requests }: { requests: MyCourse[] }) {
  const { t } = useTranslation("myLearning");
  const { reapply, busyId } = useReapplyCertificate();
  if (requests.length === 0) return null;
  return (
    <>
      <Sub title={t("certs.requests")} meta={t("certs.requestsMeta", { n: requests.length })} />
      <div className="mb-[18px] grid grid-cols-2 gap-3 max-lg:grid-cols-1">
        {requests.map((course) => (
          <CertificateRequestRow key={course.courseId} course={course} busy={busyId === course.courseId} onReapply={() => void reapply(course.courseId)} />
        ))}
      </div>
    </>
  );
}

function Sub({ title, meta, children }: { title: string; meta: string; children?: ReactNode }) {
  return (
    <div className="mb-2.5 mt-1 flex min-h-9 items-center gap-2.5">
      <b className="text-[11.5px] font-extrabold tracking-[.08em] text-fg-muted">{title}</b>
      <span className="text-[12.5px] font-semibold text-fg-subtle">{meta}</span>
      <span className="flex-1" />
      {children}
    </div>
  );
}

function Chip({ tone, icon, label }: { tone: string; icon: ReactNode; label: string }) {
  return <span className={cn("inline-flex h-7 items-center gap-1.5 rounded-full px-[11px] text-xs font-extrabold [&_svg]:size-[13px]", tone)}>{icon}{label}</span>;
}

/** The home section: summary chips + "Xem tất cả", requests, then a shelf of papers ending with the next certificate. */
export function CertificateShelf({ courses, learnerName, onSeeAll }: { courses: MyCourse[]; learnerName: string; onSeeAll: () => void }) {
  const { t } = useTranslation("myLearning");
  const shelf = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });
  const { issued, requests } = split(courses);
  const next = nextCertificate(courses);
  if (issued.length === 0 && requests.length === 0 && !next) return null;
  const pending = requests.filter((c) => c.certificate?.status === "PENDING").length;
  const refused = requests.length - pending;

  function scroll(direction: number) {
    shelf.current?.scrollBy({ left: 368 * direction, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
  function onScroll() {
    const el = shelf.current;
    if (el) setEdge({ start: el.scrollLeft <= 2, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2 });
  }

  return (
    <section aria-labelledby="my-certs">
      <div className="mb-3.5 mt-9 flex flex-wrap items-baseline gap-2.5">
        <h2 id="my-certs" className="m-0 text-[22px] font-extrabold leading-tight tracking-[-0.01em] text-fg">{t("certs.title")}</h2>
        <span className="flex flex-wrap gap-2 self-center">
          {issued.length ? <Chip tone="bg-[#dcfce7] text-ok-strong" icon={<Award aria-hidden />} label={t("certs.issuedChip", { n: issued.length })} /> : null}
          {pending ? <Chip tone="bg-[#fef3c7] text-warn-strong" icon={<Hourglass aria-hidden />} label={t("certs.pendingChip", { n: pending })} /> : null}
          {refused ? <Chip tone="bg-[#fee2e2] text-[#b91c1c]" icon={<CircleX aria-hidden />} label={t("certs.rejectedChip", { n: refused })} /> : null}
        </span>
        <span className="flex-1" />
        {issued.length || requests.length ? (
          <button type="button" onClick={onSeeAll} className="inline-flex min-h-6 items-center gap-1 text-[13.5px] font-extrabold text-brand hover:underline">
            {t("certs.all")}<ArrowRight aria-hidden className="size-4" />
          </button>
        ) : null}
      </div>
      <Requests requests={requests} />
      {issued.length || next ? (
        <>
          <Sub title={t("certs.issued")} meta={t("certs.issuedMeta", { n: issued.length })}>
            {issued.length > 3 ? (
              <span className="flex gap-1.5">
                <button type="button" aria-label={t("certs.prev")} disabled={edge.start} onClick={() => scroll(-1)} className="grid size-9 place-items-center rounded-[11px] bg-surface text-fg shadow-[0_0_0_1px_var(--color-line)] disabled:opacity-40">
                  <ChevronLeft aria-hidden className="size-4" />
                </button>
                <button type="button" aria-label={t("certs.next")} disabled={edge.end} onClick={() => scroll(1)} className="grid size-9 place-items-center rounded-[11px] bg-surface text-fg shadow-[0_0_0_1px_var(--color-line)] disabled:opacity-40">
                  <ChevronRight aria-hidden className="size-4" />
                </button>
              </span>
            ) : null}
          </Sub>
          <div ref={shelf} onScroll={onScroll} className="grid auto-cols-[350px] grid-flow-col gap-[18px] overflow-x-auto px-0.5 pb-5 pt-1 [scrollbar-width:none] max-sm:auto-cols-[85%]">
            {issued.map((course) => <CertificatePaper key={course.courseId} course={course} learnerName={learnerName} />)}
            {next ? <NextCertificateFrame course={next} /> : null}
          </div>
        </>
      ) : null}
    </section>
  );
}

type CertFilter = "all" | "issued" | "pending" | "rejected";

/** The Chứng chỉ tab: status chips, requests, then every issued certificate in a grid. */
export function CertificatesTab({ courses, learnerName, order }: { courses: MyCourse[]; learnerName: string; order: "issued" | "title" }) {
  const { t } = useTranslation("myLearning");
  const [filter, setFilter] = useState<CertFilter>("all");
  const { issued, requests } = split(courses, order === "title" ? "given" : "issued");
  const next = nextCertificate(courses);
  const pending = requests.filter((c) => c.certificate?.status === "PENDING");
  const refused = requests.filter((c) => c.certificate?.status === "REJECTED");

  if (issued.length === 0 && requests.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2.5 rounded-[24px] bg-surface px-4 pb-10 pt-12 text-center shadow-[0_0_0_1px_var(--color-line)]">
        <span aria-hidden className="grid size-16 place-items-center rounded-[20px] bg-brand-subtle text-brand"><Award className="size-7" /></span>
        <h3 className="m-0 mt-1 text-[19px] font-extrabold text-fg">{t("certs.tab.empty")}</h3>
        <p className="m-0 text-sm font-semibold text-fg-muted">{t("certs.tab.emptyText")}</p>
        {next ? <div className="mt-4 w-[350px] max-w-full"><NextCertificateFrame course={next} /></div> : null}
      </div>
    );
  }

  const chips: { key: CertFilter; label: string; n: number; icon?: ReactNode }[] = [
    { key: "all", label: t("certs.tab.all"), n: issued.length + requests.length },
    { key: "issued", label: t("certs.tab.issued"), n: issued.length, icon: <Award aria-hidden /> },
    { key: "pending", label: t("certs.tab.pending"), n: pending.length, icon: <Hourglass aria-hidden /> },
    { key: "rejected", label: t("certs.tab.rejected"), n: refused.length, icon: <CircleX aria-hidden /> },
  ];
  const shownRequests = filter === "all" ? requests : filter === "pending" ? pending : filter === "rejected" ? refused : [];
  const shownIssued = filter === "all" || filter === "issued" ? issued : [];

  return (
    <div className="pb-14">
      <div className="-mt-1 mb-[18px] flex flex-wrap gap-2">
        {chips.map((chip) => (
          <button
            key={chip.key}
            type="button"
            aria-pressed={filter === chip.key}
            onClick={() => setFilter(chip.key)}
            className={cn(
              "inline-flex h-9 items-center gap-[7px] rounded-full px-3.5 text-[13px] font-extrabold [&_svg]:size-3.5",
              filter === chip.key ? "bg-ink text-white" : "bg-surface text-fg shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:bg-soft",
            )}
          >
            {chip.icon}{chip.label}
            <em className={cn("h-5 min-w-5 rounded-full px-1.5 text-center text-[11px] font-extrabold not-italic leading-5", filter === chip.key ? "bg-white/15" : "bg-soft")}>{chip.n}</em>
          </button>
        ))}
      </div>
      <Requests requests={shownRequests} />
      {shownIssued.length || (filter === "all" && next) ? (
        <>
          <Sub title={t("certs.issued")} meta={t("certs.issuedMeta", { n: issued.length })} />
          <div className="grid grid-cols-3 gap-x-[18px] gap-y-[22px] max-lg:grid-cols-2 max-sm:grid-cols-1">
            {shownIssued.map((course) => <CertificatePaper key={course.courseId} course={course} learnerName={learnerName} />)}
            {filter === "all" && next ? <NextCertificateFrame course={next} /> : null}
          </div>
        </>
      ) : null}
    </div>
  );
}
