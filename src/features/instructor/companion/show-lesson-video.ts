/**
 * Brings a lesson's player into view and rings it once, so "watch it" visibly does something even when the panel is
 * already closed and that lesson is already open. The player may still be loading: it is looked for a few seconds.
 */
export function showLessonVideo(lessonId: string, tries = 30) {
  const player = document.querySelector<HTMLElement>(`[data-lesson-video="${lessonId}"]`);
  if (!player) {
    if (tries > 0) window.setTimeout(() => showLessonVideo(lessonId, tries - 1), 150);
    return;
  }
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  player.scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
  player.animate(
    [{ boxShadow: "0 0 0 4px var(--color-brand)" }, { boxShadow: "0 0 0 4px var(--color-brand)", offset: 0.7 }, { boxShadow: "0 0 0 4px transparent" }],
    { duration: 1800 },
  );
}
