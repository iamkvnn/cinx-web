import { Skeleton } from "@/shared/ui/learn/Skeleton";

/** The three columns of the reading page while the policy loads. */
export function PolicyReadSkeleton() {
  return (
    <div aria-busy className="mx-auto max-w-[1600px] px-8 pb-16 max-sm:px-4">
      <Skeleton className="mb-[18px] mt-[22px] h-3.5 w-40" />
      <div className="grid grid-cols-[250px_minmax(0,1fr)_300px] items-start gap-12 max-lg:grid-cols-1">
        <div className="grid gap-3.5 max-lg:hidden">
          {[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-[18px] w-full" />)}
        </div>
        <div>
          <Skeleton className="h-10 w-7/12 rounded-[10px]" />
          <Skeleton className="mt-4 h-[18px] w-5/12" />
          <div className="mt-9 grid gap-3">
            {["96%", "100%", "92%", "100%", "64%"].map((width, i) => <Skeleton key={i} className="h-4" style={{ width }} />)}
          </div>
        </div>
        <Skeleton className="h-[150px] w-full rounded-2xl max-lg:hidden" />
      </div>
    </div>
  );
}

/** Four rows shaped like a PolicyRow. */
export function PolicyListSkeleton() {
  return (
    <div aria-busy className="border-t-[1.5px] border-fg">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="grid grid-cols-[56px_minmax(0,1fr)_150px_28px] items-center gap-5 px-2 py-7 shadow-[0_1px_0_var(--color-line)] max-md:grid-cols-[40px_minmax(0,1fr)]">
          <Skeleton className="h-[15px] w-6" />
          <span className="grid gap-2.5">
            <Skeleton className="h-[22px] w-5/12" />
            <Skeleton className="h-[15px] w-9/12" />
          </span>
          <Skeleton className="h-7 w-full max-md:hidden" />
        </div>
      ))}
    </div>
  );
}
