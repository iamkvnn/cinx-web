import type { Scene } from "../../lesson-ai/model";

/** How many sentences the narration has, split as render splits them: after . ! ? … followed by a space (close enough for a hint). */
export function sentenceCount(narration: string) {
  const text = narration.trim();
  return text ? text.split(/(?<=[.!?…])\s+/).length : 0;
}

/** A line's cue names a sentence the narration no longer has: the words were edited by hand (BR-AIS-15). */
export const needsReattach = (scene: Scene) => {
  const count = sentenceCount(scene.narration);
  return Boolean(scene.cues?.some((cue) => cue !== null && cue >= count));
};
