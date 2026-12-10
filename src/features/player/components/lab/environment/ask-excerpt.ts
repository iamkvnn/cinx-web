import { useAgentStore } from "@/features/assistant";

const MAX = 4000;

/**
 * Sends a learner's selection to CozX as an excerpt: the panel opens with it in the composer, nothing is sent yet. `ref` is
 * the file's path or the task the check belongs to; the server caps label and ref, so they are cut here first.
 */
export function askAbout(text: string, source: "terminal" | "file" | "check", label: string, ref?: string) {
  useAgentStore.getState().attach({
    kind: "lab_excerpt", id: `x-${Date.now()}`, label: label.slice(0, 120), text: text.slice(0, MAX), source,
    ...(ref ? { ref: ref.slice(0, 300) } : {}),
  });
}
