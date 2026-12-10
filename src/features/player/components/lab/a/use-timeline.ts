import { useEffect, useState } from "react";
import type { LabAttempt } from "@/shared/types/lab";

export interface Timeline {
  id: string;
  queued: number;
  running?: number;
  done?: number;
}

/**
 * When the screen saw each stage of an attempt (QUEUED → RUNNING → DONE), so the pipeline can say how long each
 * took. Measured on `performance.now`, which the preview's fixed clock leaves running.
 */
export function useTimeline(attempt: Pick<LabAttempt, "id" | "status"> | null): Timeline | null {
  const [line, setLine] = useState<Timeline | null>(null);
  const id = attempt?.id ?? null;
  const status = attempt?.status ?? null;
  useEffect(() => {
    if (!id || !status) return;
    const at = performance.now();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a stage is timed when its status arrives
    setLine((cur) => {
      const base: Timeline = cur && cur.id === id ? cur : { id, queued: at };
      if (status === "RUNNING" && base.running === undefined) return { ...base, running: at };
      if ((status === "DONE" || status === "ERROR") && base.done === undefined) return { ...base, running: base.running ?? at, done: at };
      return base === cur ? cur : base;
    });
  }, [id, status]);
  return line && line.id === id ? line : null;
}
