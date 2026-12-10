import { createElement } from "react";
import { findIcon } from "./icon-pack";

/** An icon of the library drawn from its node data, in the current text colour; nothing for an id the library does not hold. */
export function Icon({ id, size, className }: { id: string | null | undefined; size: number | string; className?: string }) {
  const found = findIcon(id);
  if (!found) return null;
  const { pack, icon } = found;
  const length = typeof size === "number" ? `${size}cqw` : size;
  return (
    <svg
      aria-hidden
      className={className}
      viewBox={`0 0 ${pack.viewBox} ${pack.viewBox}`}
      fill={pack.stroke ? "none" : "currentColor"}
      stroke={pack.stroke ? "currentColor" : "none"}
      strokeWidth={pack.stroke ? 2 : undefined}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ width: length, height: length, display: "block", flexShrink: 0 }}
    >
      {icon.nodes.map(([tag, attrs], at) => createElement(tag, { key: at, ...attrs }))}
    </svg>
  );
}
