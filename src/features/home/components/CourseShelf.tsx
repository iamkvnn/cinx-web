import { Link } from "react-router";
import { ArrowRight, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/ui/Button";
import { CourseCard } from "@/shared/ui/learn/CourseCard";
import { CourseCardSkeleton } from "@/shared/ui/learn/Skeleton";
import { useNewCourses } from "../lib/home-data";

/** "Mới ra mắt": the catalog's newest courses, a row that scrolls sideways on a phone. */
export function NewCoursesShelf({ skipIds }: { skipIds: Set<string> }) {
  const { t } = useTranslation("learnerHome");
  const shelf = useNewCourses();
  const courses = (shelf.data ?? []).filter((c) => c.id && !skipIds.has(c.id)).slice(0, 4);
  if (shelf.isSuccess && !courses.length) return null;
  return (
    <section aria-labelledby="home-new" className="flex flex-col gap-3">
      <header className="flex items-baseline gap-3">
        <h2 id="home-new" className="m-0 text-lg font-extrabold text-fg">{t("shelf.new")}</h2>
        <span className="text-sm font-semibold text-fg-muted max-sm:hidden">{t("shelf.newMeta")}</span>
        <Link to={`/courses?sort=${encodeURIComponent("createdAt,desc")}`} className="ml-auto inline-flex min-h-6 items-center gap-1 text-sm font-bold text-brand hover:underline">{t("shelf.seeAll")}<ArrowRight aria-hidden className="size-4" /></Link>
      </header>
      {shelf.isError ? (
        <p role="alert" className="m-0 flex items-center gap-3 rounded-lg bg-surface px-4 py-3 text-sm font-medium text-fg-muted shadow-xs">
          {t("shelf.error")}
          <Button variant="soft" size="sm" loading={shelf.isFetching} onClick={() => void shelf.refetch()}><RefreshCw aria-hidden />{t("shelf.retry")}</Button>
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4 max-md:flex max-md:snap-x max-md:snap-mandatory max-md:overflow-x-auto max-md:pb-3">
          {shelf.isPending
            ? [0, 1, 2, 3].map((i) => <div key={i} className="max-md:w-64 max-md:shrink-0"><CourseCardSkeleton /></div>)
            : courses.map((course) => <div key={course.id} className="grid max-md:w-64 max-md:shrink-0 max-md:snap-start"><CourseCard course={course} /></div>)}
        </div>
      )}
    </section>
  );
}
