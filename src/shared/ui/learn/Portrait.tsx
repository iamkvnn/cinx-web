import { useState } from "react";
import { cn } from "@/shared/lib/utils";

interface PortraitProps {
  src?: string | null;
  /** Alt text, and the source of the initials shown when there is no photo. */
  name: string;
  /** Pixels, or "fill" for the parent's full width at 1:1. */
  size?: number | "fill";
  className?: string;
}

function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return letters.map((word) => word[0]).join("").toUpperCase();
}

/** A square photo with rounded corners; initials on a quiet tile when there is no photo or it fails to load. */
export function Portrait({ src, name, size = 96, className }: PortraitProps) {
  const [failed, setFailed] = useState(false);
  const px = typeof size === "number" ? size : null;
  const style = px === null ? { borderRadius: "10%" } : { width: px, height: px, borderRadius: Math.min(32, Math.round(px * 0.25)) };
  return (
    <span style={style} className={cn("relative block shrink-0 overflow-hidden bg-brand-subtle", px === null && "aspect-square w-full", className)}>
      {src && !failed ? (
        <img src={src} alt={name} onError={() => setFailed(true)} className="size-full object-cover" />
      ) : (
        <span aria-hidden className="grid size-full place-items-center font-extrabold text-brand" style={{ fontSize: Math.round((px ?? 288) * 0.33) }}>
          {initials(name)}
        </span>
      )}
    </span>
  );
}
