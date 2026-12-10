import { cn } from "@/shared/lib/utils";
import { Portrait } from "@/shared/ui/learn/Portrait";

/** The portrait filling its box; without a photo, initials sized to the box (Portrait's own fall back to a fixed size). */
export function InstructorFace({ src, name, className }: { src?: string | null; name: string; className?: string }) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const initials = (words.length > 1 ? words[0][0] + words[words.length - 1][0] : words[0]?.[0] ?? "").toUpperCase();
  return src ? <Portrait src={src} name={name} size="fill" /> : (
    <span role="img" aria-label={name} className={cn("grid aspect-square size-full place-items-center bg-brand-subtle font-bold text-brand", className)}><span>{initials}</span></span>
  );
}
