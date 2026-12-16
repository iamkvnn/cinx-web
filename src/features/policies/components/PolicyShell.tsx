import type { ReactNode } from "react";
import { LearnFooter } from "@/features/catalog/components/LearnFooter";
import { LearnNav } from "@/features/catalog/components/LearnNav";

export const policyPrimaryButton = "tactile inline-flex h-12 items-center gap-2 rounded-[14px] bg-brand px-[22px] text-[15px] font-extrabold text-on-brand hover:bg-brand-hover disabled:opacity-60";
export const policyGhostLink = "inline-flex h-12 items-center rounded-[14px] bg-surface px-5 text-[15px] font-bold text-fg shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:bg-soft";

/** The learner frame both policy pages sit in. */
export function PolicyShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-canvas font-learn text-fg">
      <LearnNav />
      <div className="flex-1">{children}</div>
      <LearnFooter />
    </div>
  );
}
