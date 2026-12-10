import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { PREVIEW_FRAME_PREFIX } from "@/shared/config/preview";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Frame } from "../preview/PreviewHost";
import { WIDTHS } from "../preview/widths";
import { REVIEW_BOARDS } from "./boards";
import type { ReviewBoard, ReviewPair } from "./types";

const GAP = 16;

/** The variant as a whole tab: main.tsx turns `frame` into the window name, so the page runs on the same fixtures. */
function soloHref(path: string, name: string) {
  return `${path}${path.includes("?") ? "&" : "?"}frame=${encodeURIComponent(name)}`;
}

/** One row: the pair's variants side by side at one width, scaled together to fit the row. */
function PairRow({ pair, width, height }: { pair: ReviewPair; width: number; height: number }) {
  const rowRef = useRef<HTMLDivElement>(null);
  const [rowWidth, setRowWidth] = useState(1200);

  useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const observer = new ResizeObserver(([entry]) => setRowWidth(entry.contentRect.width));
    observer.observe(row);
    return () => observer.disconnect();
  }, []);

  // wide frames go two to a row so each stays readable; phone frames all fit on one
  const perRow = width >= 768 ? Math.min(2, pair.variants.length) : pair.variants.length;
  const scale = Math.min(1, (rowWidth - GAP * (perRow - 1)) / (perRow * width));

  return (
    <section className="rounded-lg bg-surface p-4 shadow-sm">
      <header className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="m-0 text-lg font-extrabold">{pair.title}</h2>
        <code className="text-xs text-fg-subtle">{pair.path}</code>
        {pair.decision ? <Badge tone="ok">Đã chốt: {pair.decision}</Badge> : null}
      </header>
      {pair.note ? <p className="mb-3 mt-0 text-sm text-fg-muted">{pair.note}</p> : null}
      <div ref={rowRef} className="flex flex-wrap items-start" style={{ gap: GAP }}>
        {pair.variants.map((v) => {
          const persona = v.persona ?? pair.persona;
          const name = `${PREVIEW_FRAME_PREFIX}${persona}:${v.state ?? "default"}${v.flags ? `:${v.flags}` : ""}`;
          return (
            <div key={v.label} className="flex flex-col gap-1">
              <span className="flex items-baseline gap-2">
                <b className="text-sm">{v.label}</b>
                <a href={soloHref(v.path ?? pair.path, name)} target="_blank" rel="noreferrer" className="text-xs font-bold text-brand hover:underline">Mở riêng ↗</a>
              </span>
              <Frame src={v.path ?? pair.path} name={name} width={width} height={height} scale={scale} />
            </div>
          );
        })}
      </div>
    </section>
  );
}

function BoardList() {
  if (REVIEW_BOARDS.length === 0) return <p className="m-0 text-sm text-fg-muted">Chưa có bảng nào. Bảng của một flow đang thiết kế sẽ hiện ở đây.</p>;
  return (
    <ul className="m-0 grid list-none gap-3 p-0">
      {REVIEW_BOARDS.map((b) => (
        <li key={b.id}>
          <Link to={`?board=${b.id}`} className="block rounded-lg bg-surface p-4 shadow-sm hover:shadow-md">
            <b className="block text-base">{b.title}</b>
            <span className="text-xs text-fg-muted">claude-dev/{b.flow}/ · {b.pairs.length} trang</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/**
 * Dev-only review boards (/dev/review): previews still being designed, the current screen beside each proposal,
 * at one design width. Frames run on fixtures, so the page works with the gateway down.
 */
export function ReviewPage() {
  const [params, setParams] = useSearchParams();
  const board: ReviewBoard | undefined = REVIEW_BOARDS.find((b) => b.id === params.get("board"));
  const width = WIDTHS.find((w) => w.width === Number(params.get("w"))) ?? WIDTHS[2];

  useEffect(() => {
    document.title = board ? `${board.title} · Review | Cinx` : "Review | Cinx";
  }, [board]);

  const setWidth = (w: number) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("w", String(w));
      return next;
    }, { replace: true });

  return (
    <div className="min-h-dvh bg-canvas p-4 font-learn text-fg">
      <header className="mb-4 flex flex-wrap items-center gap-3">
        <Link to="/dev/review" className="font-extrabold">Review</Link>
        {board ? <span className="font-semibold">› {board.title}</span> : null}
        {board ? (
          <div className="flex gap-1" role="group" aria-label="Bề rộng">
            {WIDTHS.map((w) => (
              <Button key={w.width} size="sm" variant={w.width === width.width ? "primary" : "ghost"} aria-pressed={w.width === width.width} onClick={() => setWidth(w.width)}>
                {w.width}
              </Button>
            ))}
          </div>
        ) : null}
        <span className="text-xs text-fg-muted">Bản đang thiết kế, dữ liệu giả, chỉ có ở dev · màn đã build: /dev/preview · bảng: src/dev/review/boards</span>
      </header>
      {board ? (
        <div className="grid gap-4">
          {board.intro ? <p className="m-0 text-sm text-fg-muted">{board.intro}</p> : null}
          {board.pairs.map((pair) => <PairRow key={pair.title} pair={pair} width={width.width} height={width.height} />)}
        </div>
      ) : (
        <BoardList />
      )}
    </div>
  );
}
