import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ArrowRight, CircleCheck, Inbox, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { usePageTitle } from "@/shared/components/PageTitle";
import { cn } from "@/shared/lib/utils";
import { useToastStore } from "@/shared/stores/toast-store";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { parseKindCode, type KindCode } from "../lib/kinds";
import { useInbox } from "../lib/studio-keys";
import { useNow } from "../lib/use-now";
import { btn } from "../ui/classes";
import { defaultCourse, filterGroups, sortGroups } from "./inbox-data";
import { InboxQueue } from "./InboxQueue";
import { InboxTopBar } from "./InboxTopBar";
import { renderTool } from "./tools/render-tool";
import { groupTitle } from "./use-count-label";
import { useHotkey } from "@/shared/ui/use-hotkey";

/** Case- and accent-insensitive ("helm" finds "Helm", "chung chi" finds "Chứng chỉ"). */
const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").replaceAll("đ", "d").replaceAll("Đ", "D").toLowerCase();

/**
 * Hộp việc (/instructor/inbox, SA4-B in sg-studio): the course chips on top, the queue of work groups on the left,
 * the open group's tool on the right. URL: ?course=<id|all>&kind=<g|q|r|c|b>&q=<text>&group=<key>. The inbox is one
 * query; the course, kind and search filters are applied here (the search matches group and course titles, as the
 * server's q does).
 */
export function InboxPage() {
  const { t } = useTranslation("studio");
  usePageTitle(t("inbox.pageTitle"));
  const [params, setParams] = useSearchParams();
  const addToast = useToastStore((s) => s.addToast);
  const now = useNow();
  const inbox = useInbox("");
  const searchRef = useRef<HTMLInputElement>(null);
  const [finishedAt, setFinishedAt] = useState<{ key: string; data: typeof inbox.data } | null>(null);
  const [drawer, setDrawer] = useState(false);
  const warnedRef = useRef<string | null>(null);

  const { data, isFetching, refetch } = inbox;
  const course = params.get("course") || defaultCourse(data);
  const kind = parseKindCode(params.get("kind"));
  const query = params.get("q") ?? "";
  const groupParam = params.get("group");
  const searching = query.trim().length > 0;

  const finished = finishedAt && finishedAt.data === data ? finishedAt.key : null;
  const live = (data?.groups ?? []).filter((g) => g.key !== finished);
  const liveInbox = data ? { ...data, groups: live } : data;
  const filtered = filterGroups(liveInbox, { course: searching ? "all" : course, kind });
  const needle = fold(query.trim());
  const visible = sortGroups(searching ? filtered.filter((g) => fold(`${groupTitle(g, t)} ${g.title} ${g.courseTitle}`).includes(needle)) : filtered);
  const fromParam = groupParam ? live.find((g) => g.key === groupParam) : undefined;
  const selected = fromParam ?? (groupParam ? undefined : visible[0]);

  const update = useCallback(
    (patch: Record<string, string | null>) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [k, v] of Object.entries(patch)) {
            if (v) next.set(k, v);
            else next.delete(k);
          }
          return next;
        },
        { replace: true, preventScrollReset: true },
      ),
    [setParams],
  );

  const hrefFor = (key: string) => {
    const next = new URLSearchParams(params);
    next.set("group", key);
    if (!next.has("course")) next.set("course", course);
    return `?${next.toString()}`;
  };

  // a ?group that no longer exists (done elsewhere, or not yours): say so once and fall back to the queue
  useEffect(() => {
    if (!groupParam || !data || isFetching || finished === groupParam) return;
    if (data.groups.some((g) => g.key === groupParam) || warnedRef.current === groupParam) return;
    warnedRef.current = groupParam;
    addToast(t("inbox.states.gone"), "info");
    update({ group: null });
    void refetch();
  }, [groupParam, data, isFetching, finished, addToast, t, update, refetch]);

  // "/" focuses the search when focus is not in a field
  useHotkey("/", () => {
    setDrawer(true);
    requestAnimationFrame(() => searchRef.current?.focus());
  }, true, { inside: "[role=dialog]" });

  function open(key: string) {
    setDrawer(false);
    update({ group: key, course: params.get("course") ?? course });
  }

  function onFinished() {
    if (!selected) return;
    const done = selected.key;
    setFinishedAt({ key: done, data });
    void refetch();
    const at = visible.findIndex((g) => g.key === done);
    const next = visible.slice(at + 1)[0] ?? visible.slice(0, Math.max(0, at)).find((g) => g.key !== done);
    update({ group: next?.key ?? null, course: params.get("course") ?? course });
  }

  const courseInfo = data?.courses.find((c) => c.courseId === course);
  const nextCourse = data?.courses.find((c) => c.courseId !== course && c.waiting > 0);

  let main;
  if (inbox.isPending) {
    main = (
      <section aria-busy="true" className="flex min-h-0 flex-col">
        <div className="flex items-center gap-3.5 bg-surface px-[22px] py-3.5 shadow-[0_1px_0_var(--color-line)]">
          <Skeleton className="size-[38px] rounded-[11px]" />
          <span className="grid flex-1 gap-2"><Skeleton className="h-3.5 w-2/5" /><Skeleton className="h-2.5 w-1/4" /></span>
        </div>
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_360px] max-lg:grid-cols-1">
          <div className="grid content-start gap-3 p-[22px]"><Skeleton className="h-10" /><Skeleton className="h-[360px] rounded-xl" /></div>
          <div className="grid content-start gap-3 bg-surface p-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-7" />)}<Skeleton className="h-[90px]" /></div>
        </div>
      </section>
    );
  } else if (inbox.isError || !data) {
    main = (
      <section className="grid place-items-center p-10 text-center">
        <div className="grid justify-items-center gap-2.5">
          <Inbox aria-hidden className="size-11 text-line-strong" />
          <b className="text-sm font-extrabold text-fg-subtle">{t("inbox.states.pickWhenBack")}</b>
        </div>
      </section>
    );
  } else if (selected) {
    main = renderTool({ group: selected, now, onFinished });
  } else if (searching || kind) {
    main = (
      <section className="grid place-items-center p-10 text-center">
        <div className="grid justify-items-center gap-2.5">
          <Inbox aria-hidden className="size-11 text-line-strong" />
          <b className="text-sm font-extrabold text-fg-subtle">{t("inbox.states.pickGroup")}</b>
        </div>
      </section>
    );
  } else {
    // celebrate only when something was handled today; otherwise a neutral line, same icon as the queue's
    const handled = data.doneToday > 0;
    main = (
      <section className="grid place-items-center p-10 text-center">
        <div className="grid max-w-[440px] justify-items-center gap-2.5">
          <CircleCheck aria-hidden className={cn("size-11", handled ? "text-ok" : "text-line-strong")} strokeWidth={1.5} />
          {handled ? (
            <>
              <b className="text-[19px] font-extrabold leading-snug">{courseInfo ? t("inbox.states.allClear", { course: courseInfo.title }) : t("inbox.states.allClearAll")}</b>
              <p className="m-0 text-[13.5px] font-medium leading-relaxed text-fg-muted">{t("inbox.states.handledToday", { n: data.doneToday })}</p>
            </>
          ) : (
            <b className="text-sm font-extrabold text-fg-subtle">{t("inbox.states.idle")}</b>
          )}
          <div className="flex flex-wrap justify-center gap-2.5">
            {nextCourse ? (
              <button type="button" onClick={() => update({ course: nextCourse.courseId, group: null })} className={btn("primary")}>
                {t("inbox.states.goCourse", { course: nextCourse.title, n: nextCourse.waiting })}
                <ArrowRight aria-hidden />
              </button>
            ) : null}
            <Link to="/instructor/inbox/done" className={btn("ghost")}>{t("inbox.states.seeDone")}</Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="flex h-[calc(100dvh-var(--studio-header)-var(--bottom-offset))] flex-col [&_p]:font-learn">
      <InboxTopBar
        courses={data?.courses ?? []}
        course={searching ? "all" : course}
        onCourse={(c) => update({ course: c, group: null, q: null })}
        hideCounts={!data}
        current="queue"
        onOpenQueue={() => setDrawer(true)}
        queueCount={visible.length}
      />
      <div className="relative grid min-h-0 flex-1 grid-cols-[340px_minmax(0,1fr)] max-lg:grid-cols-1">
        {drawer ? <button type="button" aria-label={t("common.close")} onClick={() => setDrawer(false)} className="absolute inset-0 z-10 bg-[rgba(12,11,30,.28)] lg:hidden" /> : null}
        <div className={cn("min-h-0 max-lg:absolute max-lg:inset-y-0 max-lg:left-0 max-lg:z-20 max-lg:w-[340px] max-lg:max-w-[88vw] max-lg:shadow-xl", !drawer && "max-lg:hidden")}>
          {drawer ? (
            <button type="button" onClick={() => setDrawer(false)} aria-label={t("common.close")} className="absolute right-2 top-2 z-[1] grid size-8 place-items-center rounded-lg text-fg-subtle hover:bg-soft lg:hidden [&_svg]:size-4">
              <X />
            </button>
          ) : null}
          <InboxQueue
            inbox={liveInbox}
            loading={inbox.isPending}
            error={inbox.isError}
            onRetry={() => void inbox.refetch()}
            course={course}
            kind={kind}
            query={query}
            groups={visible}
            selectedKey={selected?.key ?? null}
            now={now}
            hrefFor={hrefFor}
            onOpen={open}
            onKind={(k: KindCode | null) => update({ kind: k, group: null })}
            onQuery={(text) => update({ q: text || null, group: null })}
            onCourse={(c) => update({ course: c, group: null, q: null })}
            searchRef={searchRef}
          />
        </div>
        <div className="flex min-h-0 min-w-0 flex-col">{main}</div>
      </div>
    </div>
  );
}
