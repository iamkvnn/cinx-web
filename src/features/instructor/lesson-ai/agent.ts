import type { AgentChange, AssistantPlacement } from "@/shared/types";

/** CozX's placement for the lesson workspace and the entity its draft edits carry (`assistant/app/agent/persona.py`). */
export const LESSON_DRAFT_PLACEMENT: AssistantPlacement = "instructor_lesson_draft";
export const LESSON_DRAFT_ENTITY: AgentChange["entity"] = "lesson_draft";
