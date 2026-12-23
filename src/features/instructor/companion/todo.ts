import type { TurnView } from "@/features/assistant/useAssistantTurn";
import type { AssistantTodo } from "@/shared/types";

const WAITS = new Set(["question", "outline", "permission", "style_options"]);
const RESULTS = new Set(["draft_change", "style_changed"]);

/**
 * The checklist as it stands once its turn is over. The model often ends without ticking the last steps: a turn that
 * finished with something to show has done what it was doing; any other one leaves those steps open.
 */
export function settleTodo(data: AssistantTodo, turn: Pick<TurnView, "phase" | "actions" | "cards">): AssistantTodo {
  if (turn.phase === "streaming" || !data.items.some((item) => item.state === "doing")) return data;
  const delivered = turn.phase === "done" && !turn.cards.some((card) => WAITS.has(card.kind))
    && (turn.actions.length > 0 || turn.cards.some((card) => RESULTS.has(card.kind)));
  const items = data.items.map((item) => (item.state === "doing" ? { ...item, state: delivered ? ("done" as const) : ("todo" as const) } : item));
  return { ...data, items, percent: delivered ? undefined : data.percent };
}
