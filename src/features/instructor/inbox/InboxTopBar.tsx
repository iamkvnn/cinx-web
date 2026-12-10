import { Link } from "react-router";
import { Archive, Keyboard, ListFilter } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { InboxCourse } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/Popover";
import { Kbd } from "../ui/StudioBits";
import { CoursePicker } from "./CoursePicker";

interface InboxTopBarProps {
  courses: InboxCourse[];
  course: string;
  onCourse: (course: string) => void;
  hideCounts: boolean;
  /** "done" on Đã xử lý */
  current: "queue" | "done";
  /** below 1024px the queue is a drawer */
  onOpenQueue?: () => void;
  queueCount?: number;
  /** the course chips link to the queue from Đã xử lý */
  doneHref?: string;
}

const SHORTCUTS: [string[], string][] = [
  [["/"], "search"],
  [["↑", "↓"], "move"],
  [["↵"], "open"],
  [["⌘", "↵"], "save"],
  [["A"], "approve"],
  [["⌘", "K"], "studio"],
];

/** The bar above both zones (sg-studio .top): title, course chips, Đã xử lý and the shortcuts. */
export function InboxTopBar({ courses, course, onCourse, hideCounts, current, onOpenQueue, queueCount, doneHref = "/instructor/inbox/done" }: InboxTopBarProps) {
  const { t } = useTranslation("studio");
  const link = "inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-[13px] font-bold text-fg-muted hover:bg-soft hover:text-fg [&_svg]:size-[15px]";
  return (
    <div className="flex flex-none items-center gap-3.5 bg-surface px-6 py-[13px] shadow-[0_1px_0_var(--color-line)] max-md:flex-wrap max-md:px-3">
      <h1 className="m-0 shrink-0 whitespace-nowrap text-[19px] font-extrabold leading-none">{t("inbox.title")}</h1>
      <div className="min-w-0 flex-1 overflow-hidden max-md:order-last max-md:basis-full">
        <CoursePicker courses={courses} selected={course} onSelect={onCourse} hideCounts={hideCounts} />
      </div>
      {onOpenQueue ? (
        <button type="button" onClick={onOpenQueue} className={cn(link, "lg:hidden")}>
          <ListFilter aria-hidden />
          {t("inbox.queue.drawer", { n: queueCount ?? 0 })}
        </button>
      ) : null}
      <Link to={current === "done" ? "/instructor/inbox" : doneHref} aria-current={current === "done" ? "page" : undefined} className={cn(link, current === "done" && "text-ink")}>
        <Archive aria-hidden />
        {t("inbox.done")}
      </Link>
      <Popover>
        <PopoverTrigger className={cn(link, "max-sm:hidden")}>
          <Keyboard aria-hidden />
          {t("inbox.shortcuts")}
        </PopoverTrigger>
        <PopoverContent align="end" className="w-72 rounded-[14px] border-line p-3 font-learn">
          <b className="mb-2 block text-[13px] font-extrabold">{t("inbox.keys.title")}</b>
          <dl className="m-0 grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 text-[12.5px] font-medium text-fg-muted">
            {SHORTCUTS.map(([keys, name]) => (
              <div key={name} className="contents">
                <dt className="flex gap-1">{keys.map((k) => <Kbd key={k}>{k}</Kbd>)}</dt>
                <dd className="m-0">{t(`inbox.keys.${name}`)}</dd>
              </div>
            ))}
          </dl>
        </PopoverContent>
      </Popover>
    </div>
  );
}
