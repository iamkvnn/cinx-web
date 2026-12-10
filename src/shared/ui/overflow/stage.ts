import { createParticles, type Particles } from "./particles";
import "./overflow.css";

export interface OverflowStage {
  root: HTMLDivElement;
  P: Particles;
  readonly W: number;
  readonly H: number;
  alive(): boolean;
  /** Resolves true after `ms`, or false once the stage has closed: `if (!(await s.wait(300))) return;`. */
  wait(ms: number): Promise<boolean>;
  /** Adds an element from markup; `under` puts it below the particles. */
  el<T extends Element = HTMLDivElement>(html: string, under?: boolean): T;
  /** Starts a Web Animation that the stage cancels when it closes; fills both ways unless told otherwise. */
  anim(node: Element, frames: Keyframe[], opts: KeyframeAnimationOptions): Animation;
  /** The centre and size of an element, in the stage's (the window's) coordinates. */
  at(node: Element): { x: number; y: number; w: number; h: number };
  close(): void;
}

/**
 * A full-window layer for one moment (docs/overflow-moments.md): a particle canvas, room for the moment's own elements,
 * and every animation it starts, so `close` stops them all. Decorative: hidden from assistive tech and the pointer.
 * `behind` puts it as the first child of `host` (a dialog's backdrop), under the dialog's panel.
 */
export function openStage({ host = document.body, behind = false }: { host?: Element; behind?: boolean } = {}): OverflowStage {
  const root = document.createElement("div");
  root.className = behind ? "overflow-stage is-behind" : "overflow-stage";
  root.setAttribute("aria-hidden", "true");
  root.innerHTML = "<canvas></canvas>";
  if (behind) host.prepend(root);
  else host.append(root);
  const canvas = root.querySelector("canvas") as HTMLCanvasElement;
  const P = createParticles(canvas);
  P.size();
  const anims: Animation[] = [];
  const timers = new Set<number>();
  let open = true;
  const onResize = () => P.size();
  window.addEventListener("resize", onResize);

  const stage: OverflowStage = {
    root,
    P,
    get W() { return P.W; },
    get H() { return P.H; },
    alive: () => open,
    wait(ms) {
      return new Promise((done) => {
        if (!open) return done(false);
        const id = window.setTimeout(() => { timers.delete(id); done(open); }, ms);
        timers.add(id);
      });
    },
    el<T extends Element = HTMLDivElement>(html: string, under = false) {
      const t = document.createElement("template");
      t.innerHTML = html.trim();
      const node = t.content.firstElementChild as T;
      if (under) root.insertBefore(node, canvas);
      else root.append(node);
      return node;
    },
    anim(node, frames, opts) {
      const a = node.animate(frames, { fill: "both", ...opts });
      anims.push(a);
      return a;
    },
    at(node) {
      const r = node.getBoundingClientRect(), b = root.getBoundingClientRect();
      return { x: r.left - b.left + r.width / 2, y: r.top - b.top + r.height / 2, w: r.width, h: r.height };
    },
    close() {
      if (!open) return;
      open = false;
      window.removeEventListener("resize", onResize);
      timers.forEach((id) => window.clearTimeout(id));
      anims.forEach((a) => a.cancel());
      P.stop();
      root.remove();
    },
  };
  return stage;
}
