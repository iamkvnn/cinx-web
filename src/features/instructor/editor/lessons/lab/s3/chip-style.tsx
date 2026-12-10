import { CircleAlert, CircleCheck, CircleDashed, CircleX, Loader } from "lucide-react";
import type { ReactNode } from "react";
import type { CheckKind } from "./model";

/** The check chip's icon per state, and its frame: shared by the code lab and the project lab. */
export const ICON: Record<CheckKind, ReactNode> = {
  saving: <Loader aria-hidden className="size-3.5 animate-spin text-fg-subtle motion-reduce:animate-none" />,
  checking: <Loader aria-hidden className="size-3.5 animate-spin text-brand motion-reduce:animate-none" />,
  passed: <CircleCheck aria-hidden className="s3-stamp size-4 text-ok" />,
  issues: <CircleX aria-hidden className="size-4 text-bad" />,
  error: <CircleAlert aria-hidden className="size-4 text-bad" />,
  none: <CircleDashed aria-hidden className="size-4 text-fg-subtle" />,
  unsaved: <CircleDashed aria-hidden className="size-4 text-warn" />,
};

export const CHIP = "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-ctl bg-surface px-2.5 text-sm font-medium ring-1 ring-inset ring-line";
