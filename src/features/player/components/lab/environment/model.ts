import { useEffect, useState } from "react";
import { serverTime } from "@/shared/lib/server-date";
import type { LabSession } from "@/shared/types/lab-environment";

export type Phase = "NONE" | "QUEUED" | "STARTING" | "READY" | "ENDED" | "FAILED";
export type Tone = "ok" | "warn" | "bad";

export const phaseOf = (s: LabSession | null | undefined): Phase => s?.status ?? "NONE";

/** Where a session stands in the boot sequence (0 = queue … 4 = ready). */
export function bootIndex(s: LabSession | null | undefined): number {
  if (!s || s.status === "QUEUED") return 0;
  if (s.status === "READY") return 4;
  if (s.status === "STARTING") return s.stage === "SETUP" ? 3 : s.stage === "BOOTING" ? 2 : 1;
  return 0;
}

export const leftMs = (s: LabSession | null | undefined, now: number) => (s?.expiresAt ? Math.max(0, serverTime(s.expiresAt) - now) : 0);

/** The clock under 10 minutes turns warn, under 3 minutes bad. */
export const toneOf = (ms: number): Tone => (ms < 3 * 60_000 ? "bad" : ms < 10 * 60_000 ? "warn" : "ok");

export function clock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export const TONE_TEXT: Record<Tone, string> = { ok: "text-fg", warn: "text-warn-strong", bad: "text-bad-strong" };

/** Wall clock, ticking once a second while `on`. */
export function useNow(on = true, every = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    const id = window.setInterval(() => setNow(Date.now()), every);
    return () => window.clearInterval(id);
  }, [on, every]);
  return now;
}

/** The lab's labelled ports, or its one preview port under a plain label. */
export function portsOf(view: { previewPorts?: { port: number; label: string }[]; previewPort?: number | null }, fallback: string) {
  if (view.previewPorts?.length) return view.previewPorts;
  return view.previewPort ? [{ port: view.previewPort, label: fallback }] : [];
}
