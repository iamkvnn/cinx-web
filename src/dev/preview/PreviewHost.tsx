import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { PREVIEW_FRAME_PREFIX } from "@/shared/config/preview";
import type { PreviewState } from "../fixtures/types";
import { PREVIEW_ROUTES } from "./routes";
import { WIDTHS } from "./widths";


const STATE_LABEL: Record<PreviewState, string> = { default: "Có dữ liệu", empty: "Trống", error: "Lỗi", loading: "Đang tải" };

/** One route at one width, drawn at its real size and scaled down to `scale`. */
export function Frame({ src, name, width, height, scale }: { src: string; name: string; width: number; height: number; scale: number }) {
  return (
    <figure className="m-0 flex flex-col gap-1">
      <figcaption className="text-xs font-semibold text-fg-muted">{width}px</figcaption>
      <div className="overflow-hidden rounded-md border border-line bg-surface" style={{ width: width * scale, height: height * scale }}>
        <iframe
          key={`${name}${src}`}
          name={name}
          src={src}
          title={`${src} ${width}px`}
          // a long board holds dozens of whole apps: frames load as they near the viewport, or Chrome runs out of resources
          loading="lazy"
          style={{ width, height, transform: `scale(${scale})`, transformOrigin: "0 0", border: 0 }}
        />
      </div>
    </figure>
  );
}

/**
 * Dev-only route preview (/dev/preview): a route from `routes.ts` in preview mode (fixtures, fake user)
 * at the four design widths side by side, or at one width full size.
 */
export function PreviewHost() {
  const [params, setParams] = useSearchParams();
  const route = PREVIEW_ROUTES.find((r) => r.id === params.get("route")) ?? PREVIEW_ROUTES[0];
  const state = (route.states.find((s) => s === params.get("state")) ?? route.states[0]) as PreviewState;
  const width = Number(params.get("w")) || 0;
  const name = `${PREVIEW_FRAME_PREFIX}${route.persona}:${state}${route.flags ? `:${route.flags}` : ""}`;
  const rowRef = useRef<HTMLDivElement>(null);
  const [rowWidth, setRowWidth] = useState(1200);

  useEffect(() => {
    document.title = "Route preview | Cinx";
  }, []);

  useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const observer = new ResizeObserver(([entry]) => setRowWidth(entry.contentRect.width));
    observer.observe(row);
    return () => observer.disconnect();
  }, []);

  const set = (key: string, value: string | null) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value === null) next.delete(key);
      else next.set(key, value);
      return next;
    }, { replace: true });

  const shown: readonly { width: number; height: number }[] = width ? WIDTHS.filter((w) => w.width === width) : WIDTHS;
  const gap = 16;
  // all four share the row in proportion to their widths; one width alone is drawn at full size
  const scale = width ? 1 : Math.min(1, (rowWidth - gap * (shown.length - 1)) / shown.reduce((n, w) => n + w.width, 0));

  return (
    <div className="min-h-dvh bg-canvas p-4 font-learn text-fg">
      <header className="mb-4 flex flex-wrap items-center gap-3">
        <b className="mr-2">Route preview</b>
        <label className="flex items-center gap-2 text-sm">
          Trang
          <select className="rounded-sm border border-line-strong bg-surface px-2 py-1" value={route.id} onChange={(e) => set("route", e.target.value)}>
            {PREVIEW_ROUTES.map((r) => <option key={r.id} value={r.id}>{r.id} · {r.path} · {r.persona}</option>)}
          </select>
        </label>
        <div className="flex gap-1" role="group" aria-label="Trạng thái">
          {route.states.map((s) => (
            <button key={s} type="button" aria-pressed={s === state} onClick={() => set("state", s)} className="rounded-sm px-3 py-1 text-sm aria-pressed:bg-brand aria-pressed:text-on-brand">
              {STATE_LABEL[s]}
            </button>
          ))}
        </div>
        <div className="flex gap-1" role="group" aria-label="Bề rộng">
          {[0, ...WIDTHS.map((w) => w.width)].map((w) => (
            <button key={w} type="button" aria-pressed={w === width} onClick={() => set("w", w ? String(w) : null)} className="rounded-sm px-3 py-1 text-sm aria-pressed:bg-brand aria-pressed:text-on-brand">
              {w ? `${w}` : "4 khổ"}
            </button>
          ))}
        </div>
        <span className="text-xs text-fg-muted">Dữ liệu giả, chỉ có ở môi trường dev · thêm trang trong src/dev/preview/routes.ts</span>
      </header>
      <div ref={rowRef} className="flex items-start overflow-x-auto" style={{ gap }}>
        {shown.map((w) => <Frame key={w.width} src={route.path} name={name} width={w.width} height={w.height} scale={scale} />)}
      </div>
    </div>
  );
}
