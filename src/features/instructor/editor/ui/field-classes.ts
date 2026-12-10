import { cn } from "@/shared/lib/utils";
import { field } from "../../ui/classes";

/** The input frame, red when the field has an error. */
export const inputClass = (error?: boolean, extra?: string) =>
  cn(field, "min-h-9 min-w-0 rounded-ctl px-3 py-1.5 text-sm font-normal shadow-none ring-1 ring-inset transition-shadow duration-fast focus:shadow-none focus:ring-2", error ? "ring-bad focus:ring-bad" : "ring-line-strong hover:ring-fg-subtle/40 focus:ring-brand/60", extra);
