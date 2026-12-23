import { useEffect, useState } from "react";
import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { create } from "zustand";
import { previewProposal } from "@/shared/config/preview";
import type { AgentChange } from "@/shared/types/assistant";
import { assistantKeys } from "../queries";

export type { AgentChange };

/** How long a page shows "Agent vừa thêm/sửa" on what changed. */
export const MARK_MS = 6000;

type Mark = { op: AgentChange["op"]; keys: Set<string>; at: number };

interface ChangesState {
  marks: Record<string, Mark>;
  mark: (changes: AgentChange[]) => void;
}

const keyOf = (entity: string, id: string) => `${entity}:${id}`;

// a preview frame with "agent-recent" opens with the fixture path and draft just changed by the agent
const seeded = (): Record<string, Mark> => {
  if (!import.meta.env.DEV || !previewProposal("agent-recent")) return {};
  const at = Date.now();
  const keys = new Set(["l6", "l7", "c-node-l0", "c-node-l1"]);
  return { [keyOf("learning_path", "p1")]: { op: "updated", keys, at }, [keyOf("path_draft", "act-1")]: { op: "updated", keys, at } };
};

export const useAgentChanges = create<ChangesState>()((set) => ({
  marks: seeded(),
  mark: (changes) =>
    set((state) => {
      const at = Date.now();
      const marks = { ...state.marks };
      for (const c of changes) marks[keyOf(c.entity, c.id)] = { op: c.op, keys: new Set(c.keys ?? []), at };
      return { marks };
    }),
}));

/** The agent's recent change to this entity, while it is still shown; null once `MARK_MS` has passed. */
export function useAgentMark(entity: AgentChange["entity"], id: string | null | undefined): Mark | null {
  const mark = useAgentChanges((s) => (id ? s.marks[keyOf(entity, id)] : undefined));
  const until = mark ? mark.at + MARK_MS : 0;
  const [now, tick] = useState(() => Date.now());
  useEffect(() => {
    const left = until - Date.now();
    if (left <= 0) return;
    const timer = window.setTimeout(() => tick(until), left);
    return () => window.clearTimeout(timer);
  }, [until]);
  // "mark-hold" keeps a preview frame's mark on screen for the contact sheet
  if (mark && import.meta.env.DEV && previewProposal("mark-hold")) return mark;
  return mark && until > Math.max(now, mark.at) ? mark : null;
}

// the queries that show each entity; other features' keys are named here rather than imported, so the assistant
// stays a leaf (it is the one place that knows what an agent write touches)
// what shows one course outside its editor: its own pages, the course list and the studio overview
const COURSE_PAGES: QueryKey[] = [["studio", "course"], ["studio", "courses"], ["studio", "overview"]];
const QUERIES: Record<AgentChange["entity"], QueryKey[]> = {
  learning_path: [["learning-paths"], ["study-plan"], ["my-learning", "study-plan"]],
  path_draft: [["assistant", "path-drafts"], ["assistant", "pending-action"]],
  study_plan: [["study-plan"], ["my-learning", "study-plan"], ["my-learning", "activity-summary"]],
  memory: [assistantKeys.memories],
  practice_question: [["assistant", "practice-queue"], ["studio", "editor"], ["studio", "course"]],
  course: [["studio", "editor"], ...COURSE_PAGES],
  lesson_draft: [["lesson-ai"]],
};

/** What the agent wrote: refresh exactly the queries that show it, and mark it for `MARK_MS`. */
export function applyAgentChanges(queryClient: QueryClient, changes: AgentChange[]) {
  if (!changes.length) return;
  const keys = new Map(changes.flatMap((c) => QUERIES[c.entity] ?? []).map((key) => [JSON.stringify(key), key]));
  for (const queryKey of keys.values()) void queryClient.invalidateQueries({ queryKey });
  useAgentChanges.getState().mark(changes);
}
