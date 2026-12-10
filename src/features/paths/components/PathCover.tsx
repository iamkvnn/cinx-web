import { Trophy } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import "./paths.css";

interface PathCoverProps {
  /** up to three course covers, in path order */
  covers: (string | null)[];
  variant?: "path" | "draft" | "dropped" | "completed" | "empty";
}

/** The mini 3D cover of a path (WLB's fan): three posters that spread when their row is hovered. */
export function PathCover({ covers, variant = "path" }: PathCoverProps) {
  const three = [0, 1, 2].map((i) => covers[i] ?? covers[0] ?? null);
  return (
    <span className={cn("pcover", `pcover--${variant}`)} aria-hidden>
      {three.map((src, i) =>
        variant === "empty" || (variant === "draft" && i === 2) ? (
          <span key={i} className={`pcover__card pcover__card--${i} pcover__slot`}>{i === 2 ? "+" : null}</span>
        ) : (
          <span key={i} className={`pcover__card pcover__card--${i}`}>{src ? <img src={src} alt="" /> : null}</span>
        ),
      )}
      {variant === "completed" ? <span className="pcover__seal"><Trophy /></span> : null}
    </span>
  );
}
