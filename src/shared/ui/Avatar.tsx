import { useState } from "react";
import { cn } from "@/shared/lib/utils";

interface AvatarProps {
  name: string;
  src?: string | null;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}

const sizes = { xs: "size-6 text-xs", sm: "size-8 text-xs", md: "size-10 text-sm", lg: "size-16 text-xl" } as const;
// a fixed tint per name, so the same person keeps the same colour everywhere
const tints = ["bg-brand-subtle text-brand", "bg-pop-subtle text-on-pop", "bg-ok-subtle text-ok-strong", "bg-warn-subtle text-warn-strong", "bg-ai-subtle text-ai"];

/** "Bùi Hải An" → "BA": the first and last word, as Vietnamese names read. */
function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "?";
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return `${first}${last}`.toUpperCase();
}

/** A person's photo, or their initials on a tint when there is none or it fails to load. */
export function Avatar({ name, src, size = "md", className }: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const tint = tints[[...name].reduce((sum, c) => sum + (c.codePointAt(0) ?? 0), 0) % tints.length];
  return (
    <span className={cn("relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full font-bold", sizes[size], !src || failed ? tint : "bg-soft", className)}>
      {src && !failed ? <img src={src} alt={name} className="size-full object-cover" onError={() => setFailed(true)} /> : <span role="img" aria-label={name}>{initials(name)}</span>}
    </span>
  );
}
