import { Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import type { AgentChange } from "./changes";
import { markHold } from "./mark";

/** "Agent vừa thêm" / "Agent vừa sửa": the label beside what the agent changed, fading with its highlight. */
export function AgentBadge({ op, className }: { op: AgentChange["op"]; className?: string }) {
  const { t } = useTranslation("assistant");
  return (
    <span className={cn("agent-mark__badge inline-flex h-5 shrink-0 items-center gap-1 rounded-full bg-ai-subtle px-2 text-xs font-bold text-ai [&_svg]:size-3", markHold() && "agent-mark--hold", className)}>
      <Sparkles aria-hidden />
      {t(op === "created" ? "mark.added" : "mark.changed")}
    </span>
  );
}
