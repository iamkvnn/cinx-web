import type { LearningPathDraftPayload } from "@/shared/types";
import type { DraftAction } from "./assistant-draft";

/**
 * What the workspace's quiet save keeps between renders: the newest draft, the payload waiting to be written, the write
 * running and the debounce timer. A plain object the page only calls, so a render never reads or sets its fields.
 */
export class QuietWriter {
  draft: DraftAction | null = null;
  queued: LearningPathDraftPayload | null = null;
  writing: Promise<void> | null = null;
  private timer: number | null = null;

  /** Remembers the newest draft, as the screen shows it. */
  keep(draft: DraftAction | null): void {
    this.draft = draft;
  }

  /** True while an edit waits to be written or is being written. */
  busy(): boolean {
    return this.writing !== null || this.queued !== null;
  }

  /** Remembers the payload and starts the countdown to `run`, restarting it when an edit follows another. */
  queue(payload: LearningPathDraftPayload, delayMs: number, run: () => void): void {
    this.queued = payload;
    this.cancelTimer();
    this.timer = window.setTimeout(run, delayMs);
  }

  cancelTimer(): void {
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = null;
  }

  /** Hands over the queued payload for writing. */
  take(): LearningPathDraftPayload | null {
    const payload = this.queued;
    this.queued = null;
    return payload;
  }

  begin(run: Promise<void>): void {
    this.writing = run;
  }

  end(): void {
    this.writing = null;
  }
}
