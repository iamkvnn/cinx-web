import type { ReactNode } from "react";
import { useSkySnapshot, type SkyClock } from "./sky/clock";
import { POSE_OF, type Pose } from "./sky/poses";

/** The learner drawn flat, about six heads tall, their back to the trunk on its left and facing the headline. */
function Figure({ pose, night }: { pose: Pose; night: boolean }) {
  // the head bowed over the book, or lifted to the kite
  const head = (x: number, y: number, up: boolean) => (
    <g className="hf-head">
      <circle className="hf-hair" cx={x + 1.5} cy={y - 1.5} r={7.4} />
      <ellipse className="hf-skin" cx={x - 2} cy={y + (up ? -0.5 : 1.5)} rx={5.6} ry={6.2} />
      <path className="hf-hair" d={up ? `M${x - 7} ${y - 4} Q${x - 1} ${y - 10} ${x + 7} ${y - 5}` : `M${x - 7.5} ${y - 2} Q${x - 2} ${y - 9} ${x + 7} ${y - 5}`} />
    </g>
  );
  // sitting against the bark, knees loosely up; the right arm free for the book or the kite's string
  const seated = (arm: ReactNode, up = false) => (
    <g>
      <ellipse className="hf-contact" cx={80} cy={109} rx={30} ry={4} />
      <line className="hf-pants" x1={90} y1={104} x2={68} y2={86} strokeWidth={10} />
      <line className="hf-pants" x1={68} y1={86} x2={62} y2={106} strokeWidth={8.5} />
      <ellipse className="hf-shoe" cx={59} cy={108} rx={6} ry={3.2} />
      <g className="hf-breathe">
        <line className="hf-sweater" x1={91} y1={102} x2={93} y2={72} strokeWidth={15} />
        {head(90, 60, up)}
        {arm}
      </g>
      <line className="hf-pants is-near" x1={87} y1={106} x2={71} y2={90} strokeWidth={10} />
      <line className="hf-pants is-near" x1={71} y1={90} x2={67} y2={108} strokeWidth={8.5} />
      <ellipse className="hf-shoe" cx={64} cy={110} rx={6} ry={3.2} />
    </g>
  );
  switch (pose) {
    case "lie":
      // on the grass in the crown's shade, a hand under the head, one knee up
      return (
        <g className="hf-breathe">
          <ellipse className="hf-shade" cx={56} cy={110} rx={64} ry={9} />
          <ellipse className="hf-contact" cx={62} cy={110} rx={44} ry={4} />
          <line className="hf-pants" x1={70} y1={106} x2={84} y2={92} strokeWidth={9.5} />
          <line className="hf-pants" x1={84} y1={92} x2={96} y2={106} strokeWidth={8} />
          <ellipse className="hf-shoe" cx={99} cy={107} rx={5.5} ry={3} />
          <line className="hf-pants is-near" x1={70} y1={107} x2={100} y2={108} strokeWidth={9.5} />
          <ellipse className="hf-shoe" cx={104} cy={107} rx={3.2} ry={5} />
          <line className="hf-sweater" x1={36} y1={104} x2={70} y2={106} strokeWidth={14} />
          <line className="hf-sweater" x1={38} y1={100} x2={24} y2={92} strokeWidth={6} />
          <line className="hf-skin-s" x1={24} y1={92} x2={22} y2={100} strokeWidth={4.5} />
          <circle className="hf-hair" cx={22} cy={103} r={7.4} />
          <ellipse className="hf-skin" cx={24} cy={99} rx={6.2} ry={5.4} />
        </g>
      );
    case "kite":
      return seated(
        <g className="hf-reach">
          <line className="hf-sweater" x1={88} y1={75} x2={78} y2={60} strokeWidth={6} />
          <line className="hf-skin-s" x1={78} y1={60} x2={74} y2={48} strokeWidth={4.5} />
        </g>,
        true,
      );
    default:
      return (
        <g>
          {night ? (
            <g className="hf-lantern">
              <circle className="hf-glow" cx={44} cy={100} r={24} />
              <path className="hf-frame" d="M40 96 L48 96 L47 110 L41 110 Z" />
              <circle className="hf-flame" cx={44} cy={103} r={2.6} />
            </g>
          ) : null}
          {seated(
            <g>
              <line className="hf-sweater" x1={88} y1={76} x2={80} y2={92} strokeWidth={6} />
              <line className="hf-skin-s" x1={80} y1={92} x2={70} y2={86} strokeWidth={4.5} />
              {/* the open book on the knees, its two halves in a shallow V */}
              <g className="hf-book">
                <path className="hf-cover" d="M56 82 L68 77 L72 86 L60 91 Z" />
                <path className="hf-page" d="M57 81.5 L67.5 77 L71 85 L60.5 89.5 Z" />
                <path className="hf-page hf-flip" d="M64 79 L67.5 77 L71 85 L67.5 87 Z" />
              </g>
            </g>,
          )}
        </g>
      );
  }
}

/**
 * The 2D painting's learner under the tree, doing what the hour suggests as the 3D hill's does (POSE_OF): reading in
 * the morning and by a lantern at night, resting in the crown's shade at noon, flying a kite in the afternoon. Placed
 * by the CSS variables the painting sets (--tree-x, --tree-y, --tree-s).
 */
export function HillFolk({ clock }: { clock: SkyClock }) {
  const { greeting } = useSkySnapshot(clock);
  const pose = POSE_OF[greeting] ?? "read";
  return (
    <div aria-hidden className="hf" data-pose={pose}>
      <svg className="hf-figure" viewBox="0 0 120 120">
        <Figure pose={pose} night={greeting === "night"} />
      </svg>
      {pose === "kite" ? (
        <svg className="hf-kite" viewBox="0 0 300 300">
          <path className="hf-string" d="M290 296 Q170 220 52 76" />
          <g className="hf-kite-body">
            <path className="hf-kite-a" d="M52 46 L68 70 L52 98 L36 70 Z" />
            <path className="hf-kite-b" d="M52 46 L68 70 L52 70 Z M52 98 L36 70 L52 70 Z" />
            <path className="hf-tail" d="M52 98 q-5 10 0 20 q5 10 0 20 q-5 10 0 20" />
          </g>
        </svg>
      ) : null}
    </div>
  );
}
