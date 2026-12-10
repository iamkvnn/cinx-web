import { EyeOff, FlaskConical, Lock, Package, PencilLine, type LucideIcon } from "lucide-react";
import type { LabFileRole } from "@/shared/types/lab-project";

/** The icon and tint of each file role: the learner's own files stand out, the rest stays quiet. */
export const ROLE_META: Record<LabFileRole, { icon: LucideIcon; icon$: string; badge: string }> = {
  EDITABLE: { icon: PencilLine, icon$: "text-brand", badge: "bg-brand-subtle text-brand" },
  READ_ONLY: { icon: Lock, icon$: "text-fg-subtle", badge: "bg-soft text-fg-muted" },
  VISIBLE_TEST: { icon: FlaskConical, icon$: "text-ok-strong", badge: "bg-ok-subtle text-ok-strong" },
  HIDDEN_TEST: { icon: EyeOff, icon$: "text-warn-strong", badge: "bg-warn-subtle text-warn-strong" },
  STACK: { icon: Package, icon$: "text-fg-subtle", badge: "bg-soft text-fg-muted" },
};

/** The roles an author can give a file (a stack-owned file keeps its own). */
export const AUTHOR_ROLES: LabFileRole[] = ["EDITABLE", "READ_ONLY", "VISIBLE_TEST", "HIDDEN_TEST"];
