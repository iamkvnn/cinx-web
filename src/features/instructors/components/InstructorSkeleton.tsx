import { CourseCardSkeleton, Skeleton } from "@/shared/ui/learn/Skeleton";

/** The shape of the page while the instructor loads: the profile card, the tabs, six cards. */
export function InstructorSkeleton() {
  return (
    <div aria-busy className="mx-auto max-w-[1600px] px-8 pb-20 pt-8 max-sm:px-4 max-sm:pt-4">
      <div className="grid grid-cols-1 gap-8 rounded-xl bg-surface p-10 shadow-sm ring-1 ring-line max-md:p-6 md:grid-cols-[auto_minmax(0,1fr)] lg:gap-14 lg:px-14">
        <Skeleton className="size-28 rounded-full md:size-44 lg:size-52" />
        <div className="grid content-center gap-4">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-10 w-80 max-w-full" />
          <Skeleton className="h-5 w-full max-w-xl" />
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-4 w-64 max-w-full" />)}
        </div>
      </div>
      <Skeleton className="mt-8 h-6 w-48" />
      <div className="mt-8 grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-5">
        {[0, 1, 2, 3, 4, 5].map((i) => <CourseCardSkeleton key={i} />)}
      </div>
    </div>
  );
}
