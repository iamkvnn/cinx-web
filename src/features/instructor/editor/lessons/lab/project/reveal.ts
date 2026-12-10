import { reducedMotion, tokenMs } from "../s3/model";

/** Scrolls the one scroller to an element by hand (never scrollIntoView inside a clipped dialog), then marks it once. */
export function reveal(box: HTMLElement | null, el: Element | null, focus?: HTMLElement | null) {
  if (!el || !box) return;
  const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - 16;
  box.scrollTo({ top, behavior: reducedMotion() ? "auto" : "smooth" });
  focus?.focus({ preventScroll: true });
  if (!reducedMotion()) el.animate([{ opacity: 0.35, transform: "scale(0.97)" }, { opacity: 1, transform: "none" }], { duration: tokenMs("slow"), delay: 180, easing: "cubic-bezier(0.3, 1.3, 0.6, 1)", fill: "backwards" });
}
