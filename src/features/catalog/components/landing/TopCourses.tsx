import { useState } from "react";
import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Check, Play } from "lucide-react";
import { useTranslation } from "react-i18next";
import { CategoryApi, CourseApi } from "@/shared/api/endpoints/course-api";
import { courseLinkState } from "@/shared/lib/course-link";
import type { CourseResponse } from "@/shared/types";
import { CourseCard, Meta, Price, Thumb } from "@/shared/ui/learn/CourseCard";
import { CourseCardSkeleton, Skeleton } from "@/shared/ui/learn/Skeleton";
import { CoursesTabs } from "./CoursesTabs";

const TOP_RATED = '{"rating":"DESC"}';
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, "0")}`;

/** The first course of the tab, large: what it teaches, its trailer badge, its price and a way in. */
function Spotlight({ course }: { course: CourseResponse }) {
  const { t } = useTranslation("home");
  const outcomes = (course.outcomes ?? []).filter(Boolean).slice(0, 3);
  return (
    <article className="ld-spot">
      <span className="ld-spot-media">
        <Thumb course={course} />
        {course.promoVideoUrl ? (
          <span className="ld-trailer"><i><Play aria-hidden className="size-3" /></i>{t("courses2.trailer")}{course.promoVideoDuration ? ` · ${clock(course.promoVideoDuration)}` : ""}</span>
        ) : null}
      </span>
      <span className="ld-spot-body">
        {course.category?.name ? <span className="ld-spot-cat">{course.category.name}</span> : null}
        <Link viewTransition to={course.id ? `/courses/${course.id}` : "/courses"} state={courseLinkState(course)} className="after:absolute after:inset-0 after:content-['']">
          <h4>{course.title}</h4>
        </Link>
        <span className="ld-spot-by">
          {course.instructor?.avatarUrl ? <img src={course.instructor.avatarUrl} alt="" /> : null}
          {course.instructor?.name}
        </span>
        <Meta course={course} />
        {outcomes.length ? (
          <>
            <span className="ld-label">{t("courses2.learn")}</span>
            <ul className="ld-outs">{outcomes.map((o) => <li key={o}><Check aria-hidden className="size-4" />{o}</li>)}</ul>
          </>
        ) : null}
        <span className="ld-spot-price"><Price course={course} large /></span>
        <span className="ld-btn">{t("courses2.details")}</span>
      </span>
    </article>
  );
}

/** "Khoá học được đánh giá cao": a spotlight and four cards per topic tab, top-rated first. Hidden when nothing loads. */
export function TopCourses() {
  const { t } = useTranslation(["home", "common"]);
  const [tab, setTab] = useState("all");
  const categories = useQuery({
    queryKey: ["courses", "categories"],
    queryFn: async () => (await CategoryApi.getAllCategories()).data ?? [],
  });
  const courses = useQuery({
    queryKey: ["home", "top-rated", tab, 5],
    queryFn: async ({ signal }) =>
      (await CourseApi.getAllCourses({ page: 1, size: 5, sort: TOP_RATED, categoryId: tab === "all" ? undefined : tab }, { signal })).data ?? [],
    placeholderData: (previous) => previous,
  });
  const topics = (categories.data ?? []).filter((c) => (c.courseCount ?? 1) > 0).slice(0, 5);
  if (courses.isError || (tab === "all" && courses.data?.length === 0)) return null;
  const [first, ...rest] = courses.data ?? [];

  return (
    <section className="ld-courses">
      <div className="ld-wrap">
        <div className="ld-head">
          <div>
            <h3>{t("courses2.title")}</h3>
            <p>{t("courses2.subtitle")}</p>
          </div>
          <Link to="/courses?sort=rating,desc" className="ld-more min-h-6">{t("courses2.seeAll")}<ArrowRight aria-hidden className="size-4" /></Link>
        </div>
        {categories.isPending ? (
          <div aria-hidden className="flex gap-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-24 rounded-xl" />)}</div>
        ) : topics.length > 0 ? (
          <CoursesTabs categories={topics} value={tab} onChange={setTab} allLabel={t("courses2.all")} />
        ) : null}
        <div role="tabpanel" className="ld-cgrid">
          {courses.isPending ? (
            <>
              <Skeleton className="ld-spot-skeleton rounded-[20px]" />
              {[0, 1, 2, 3].map((i) => <CourseCardSkeleton key={i} />)}
            </>
          ) : (
            <>
              {first ? <Spotlight course={first} /> : null}
              {rest.slice(0, 4).map((course) => <CourseCard key={course.id} course={course} />)}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
