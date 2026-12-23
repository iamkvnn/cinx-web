import { useRef, type PointerEvent } from "react";
import { useTranslation } from "react-i18next";
import { MAX_W, MIN_W, useAgentStore } from "./store";

/** The assistant column's left edge: drag it, or use the arrow keys, to set the width every page shares. */
export function ResizeHandle({ enabled = true, onDrag }: { enabled?: boolean; onDrag?: (dragging: boolean) => void }) {
  const { t } = useTranslation("assistant");
  const width = useAgentStore((s) => s.width);
  const setWidth = useAgentStore((s) => s.setWidth);
  const start = useRef<{ x: number; w: number } | null>(null);
  const move = (ev: PointerEvent<HTMLDivElement>) => {
    if (start.current) setWidth(start.current.w + start.current.x - ev.clientX);
  };
  const end = () => {
    start.current = null;
    onDrag?.(false);
  };
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={t("agent.resize")}
      aria-valuenow={width}
      aria-valuemin={MIN_W}
      aria-valuemax={MAX_W}
      tabIndex={enabled ? 0 : -1}
      onPointerDown={(ev) => {
        ev.currentTarget.setPointerCapture(ev.pointerId);
        start.current = { x: ev.clientX, w: width };
        onDrag?.(true);
      }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onKeyDown={(ev) => {
        if (ev.key === "ArrowLeft") setWidth(width + 24);
        if (ev.key === "ArrowRight") setWidth(width - 24);
      }}
      className="group absolute inset-y-0 left-0 z-sticky flex w-3 cursor-col-resize touch-none items-center justify-center outline-none"
    >
      <span className="h-12 w-1 rounded-full bg-line-strong opacity-0 transition-opacity duration-fast group-hover:opacity-100 group-focus-visible:opacity-100 group-active:opacity-100" />
    </div>
  );
}
