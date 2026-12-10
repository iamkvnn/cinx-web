import { cn } from "@/shared/lib/utils";

interface CourseWallProps {
  /** Thumbnail URLs; repeated to fill three rows. */
  images: string[];
  className?: string;
}

/** Decorative: three tilted rows of course thumbnails drifting behind the catalog header. */
export function CourseWall({ images, className }: CourseWallProps) {
  if (images.length === 0) return null;
  const row = (offset: number) => {
    const items = Array.from({ length: 7 }, (_, k) => images[(offset + k) % images.length]);
    return items.concat(items);
  };

  return (
    <div aria-hidden className={cn("pointer-events-none overflow-hidden", className)}>
      <div className="absolute -left-[12%] -right-[12%] top-1/2 flex -translate-y-1/2 -rotate-[9deg] flex-col gap-3.5">
        {[0, 7, 14].map((offset, r) => (
          <div
            key={offset}
            className="flex w-max gap-3.5 motion-safe:animate-[cinx-wall-drift_var(--dur)_linear_infinite]"
            style={{ ["--dur" as string]: `${48 + r * 8}s`, animationDirection: r === 1 ? "reverse" : undefined }}
          >
            {row(offset).map((src, k) => (
              <span key={k} className="block aspect-[16/10] w-[210px] shrink-0 overflow-hidden rounded-2xl">
                <img src={src} alt="" loading="lazy" className="size-full object-cover" />
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
