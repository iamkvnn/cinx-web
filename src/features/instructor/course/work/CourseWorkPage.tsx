import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { CircleCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useToastStore } from "@/shared/stores/toast-store";
import { InboxQueue } from "../../inbox/InboxQueue";
import { filterGroups, sortGroups } from "../../inbox/inbox-data";
import { renderTool } from "../../inbox/tools/render-tool";
import { groupTitle } from "../../inbox/use-count-label";
import { parseKindCode, type KindCode } from "../../lib/kinds";
import { useInbox } from "../../lib/studio-keys";
import { useNow } from "../../lib/use-now";
import { useCourse } from "../course-context";
import { DoneAssignmentView } from "../../inbox/DoneAssignmentView";

/** Case- and accent-insensitive, as Hộp việc's search. */
const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").replaceAll("đ", "d").replaceAll("Đ", "D").toLowerCase();

/**
 * Work of one course (kz-course ?work): the queue locked to the course, an open group, or a read-only ?done=<lessonId>
 * assignment history opened from the handled log.
 */
export function CourseWorkPage() {
  const { t } = useTranslation("studio");
  const course = useCourse();
  const [params, setParams] = useSearchParams();
  const addToast = useToastStore((s) => s.addToast);
  const now = useNow();
  const inbox = useInbox("");
  const searchRef = useRef<HTMLInputElement>(null);
  const [finished, setFinished] = useState<Set<string>>(new Set());
  const warnedRef = useRef<string | null>(null);

  const { data, isFetching, refetch } = inbox;
  const kind = parseKindCode(params.get("kind"));
  const query = params.get("q") ?? "";
  const groupParam = params.get("group");
  const doneLessonId = params.get("done");
  const needle = fold(query.trim());

  const live = (data?.groups ?? []).filter((g) => g.courseId === course.id && !finished.has(g.key));
  const liveInbox = data ? { ...data, groups: live } : data;
  const filtered = filterGroups(liveInbox, { course: course.id, kind });
  const visible = sortGroups(needle ? filtered.filter((g) => fold(`${groupTitle(g, t)} ${g.title}`).includes(needle)) : filtered);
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
    return `?${next.toString()}`;
  };

  // a ?group that is gone (done elsewhere, or another course's): say so once and fall back to the queue
  useEffect(() => {
    if (!groupParam || !data || isFetching || finished.has(groupParam)) return;
    if (data.groups.some((g) => g.key === groupParam && g.courseId === course.id) || warnedRef.current === groupParam) return;
    warnedRef.current = groupParam;
    addToast(t("inbox.states.gone"), "info");
    update({ group: null });
    void refetch();
  }, [groupParam, data, isFetching, finished, course.id, addToast, t, update, refetch]);

  function onFinished() {
    if (!selected) return;
    const done = selected.key;
    setFinished((prev) => new Set(prev).add(done));
    const at = visible.findIndex((g) => g.key === done);
    const next = visible.slice(at + 1)[0] ?? visible.slice(0, Math.max(0, at)).find((g) => g.key !== done);
    update({ group: next?.key ?? null });
  }

  if (doneLessonId) return <DoneAssignmentView lessonId={doneLessonId} />;

  let main = null;
  if (data && selected) main = renderTool({ group: selected, now, onFinished });
  else if (data && !inbox.isError && !live.length) {
    main = (
      <section className="grid place-items-center p-10 text-center">
        <div className="grid justify-items-center gap-2.5">
          <CircleCheck aria-hidden className="size-10 text-line-strong" strokeWidth={1.5} />
          <b className="text-sm font-semibold text-fg-subtle">{t("course.work.empty")}</b>
        </div>
      </section>
    );
  } else if (data && !inbox.isError) {
    main = (
      <section className="grid place-items-center p-10 text-center">
        <b className="text-sm font-semibold text-fg-subtle">{t("inbox.states.pickGroup")}</b>
      </section>
    );
  }

  return (
    <div className="grid h-full min-h-0 grid-cols-[330px_minmax(0,1fr)] max-lg:grid-cols-[280px_minmax(0,1fr)] max-md:grid-cols-1">
      <h1 className="sr-only">{t("course.menu.work")}</h1>
      <div className="min-h-0 max-md:max-h-[45vh]">
        <InboxQueue
          inbox={liveInbox}
          loading={inbox.isPending}
          error={inbox.isError}
          onRetry={() => void inbox.refetch()}
          course={course.id}
          kind={kind}
          query={query}
          groups={visible}
          selectedKey={selected?.key ?? null}
          now={now}
          hrefFor={hrefFor}
          onOpen={(key) => update({ group: key })}
          onKind={(k: KindCode | null) => update({ kind: k, group: null })}
          onQuery={(text) => update({ q: text || null, group: null })}
          onCourse={() => undefined}
          searchRef={searchRef}
          lockedCourse
        />
      </div>
      <div className="flex min-h-0 min-w-0 flex-col overflow-y-auto">{main}</div>
    </div>
  );
}
