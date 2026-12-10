import type { LabSessionEndReason, LabSessionTicket } from "@/shared/types/lab-environment";

/**
 * The browser's end of a lab machine's socket (`cinx/contracts/labs/cinx-lab-session-socket.md`): the terminal's bytes, the
 * file operations and an instructor's `exec`, as JSON text frames over one WebSocket. A fresh one-time ticket opens every
 * socket; a dropped socket or an exited shell is reopened with backoff, a bounded number of times.
 */

export type FsErrorCode = "NOT_FOUND" | "DENIED" | "TOO_LARGE" | "BINARY" | "OUTSIDE" | "FAILED" | "TIMEOUT" | "CLOSED";

/** A file operation the machine refused, or that did not get an answer. */
export class MachineFsError extends Error {
  readonly code: FsErrorCode;
  constructor(code: FsErrorCode) {
    super(code);
    this.name = "MachineFsError";
    this.code = code;
  }
}

export type ExecErrorCode = "FORBIDDEN" | "TIMEOUT" | "CLOSED";

/** A script that did not finish: the session may not run scripts, it ran too long, or the socket went away. */
export class MachineExecError extends Error {
  readonly code: ExecErrorCode;
  constructor(code: ExecErrorCode) {
    super(code);
    this.name = "MachineExecError";
    this.code = code;
  }
}

export interface FsEntry {
  name: string;
  dir: boolean;
  size: number;
  writable: boolean;
  /** Where a symlink points. The runner does not send it; a dev preview does. */
  link?: string;
}

export interface FsFile {
  content: string;
  writable: boolean;
}

export interface ExecResult {
  exitCode: number;
  timeMs: number;
  /** The script's stdout, the runner's first 500 characters. */
  output: string;
}

/** The runner's `session` frame: sent on connect and when the machine ends. */
export interface SessionFrame {
  status: "READY" | "ENDED";
  expiresAt: string | null;
  endReason: LabSessionEndReason | null;
}

/** `lost`: the retries ran out or the ticket was refused; `ended`: the machine is gone. */
export type LinkState = "connecting" | "open" | "reconnecting" | "lost" | "ended";

export interface MachineLink {
  /** Keys typed in a terminal (1–3; 1 when left out). */
  input(data: string, term?: number): void;
  resize(cols: number, rows: number, term?: number): void;
  /** A terminal's output; what was printed before is replayed first. Returns the unsubscribe. */
  subscribe(fn: (data: string) => void, term?: number): () => void;
  /** Ends a terminal and its processes ("Đóng terminal"); a later subscribe to its number opens a fresh one. */
  closeTerm?(term: number): void;
  list(path: string): Promise<FsEntry[]>;
  read(path: string): Promise<FsFile>;
  write(path: string, content: string): Promise<void>;
  mkdir(path: string): Promise<void>;
  rename(path: string, to: string): Promise<void>;
  remove(path: string): Promise<void>;
  /** An instructor's test machine only: runs the script as root; the runner prints it under a header with the label. */
  exec(script: string, label: string): Promise<ExecResult>;
  /** After `lost`: tries again from the first attempt. */
  retry(): void;
  close(): void;
  /** Dev previews only: the page and the files to open that a fixture machine brings along. */
  fixture?: { page: string; opening: string[]; pages?: Record<number, string> };
}

export interface LinkEvents {
  onState: (state: LinkState) => void;
  onSession: (frame: SessionFrame) => void;
  /** Every ticket the runner's owner handed out, for the preview URL it carries. */
  onTicket?: (ticket: LabSessionTicket) => void;
}

export interface MachineSocketOptions extends LinkEvents {
  /** Asks learning for a fresh ticket; called for every connection. A rejection with `refused` set ends the retries. */
  ticket: () => Promise<LabSessionTicket>;
  /** Whether a failed ticket request means the session is gone (the caller reads it from the HTTP status). */
  refused: (error: unknown) => boolean;
  /** Lines the terminal prints for the link's own events, already translated. */
  notes: { exited: string; reconnecting: string; lost: string };
}

const MAX_ATTEMPTS = 6;
const PING_MS = 25_000;
const FS_TIMEOUT_MS = 15_000;
const EXEC_TIMEOUT_MS = 10 * 60_000;
const HISTORY_CHARS = 200_000;

interface Pending {
  resolve: (frame: Record<string, unknown>) => void;
  reject: (error: Error) => void;
  timer: number;
  closed: () => Error;
}

const dim = (text: string) => `\r\n\x1b[2m${text}\x1b[0m\r\n`;
// a frame without `term` is shell 1's, as the contract says
const termOf = (f: Record<string, unknown>) => (Number.isInteger(f.term) && (f.term as number) >= 1 ? (f.term as number) : 1);

export class MachineSocket implements MachineLink {
  private readonly opts: MachineSocketOptions;
  private ws: WebSocket | null = null;
  private state: LinkState = "connecting";
  private attempts = 0;
  private serial = 0;
  private stopped = false;
  private retryTimer: number | null = null;
  private pingTimer: number | null = null;
  // per terminal (1–3): its size, what it printed, who listens; shell 1 opens with the socket, the others on demand
  private readonly sizes = new Map<number, { cols: number; rows: number }>();
  private readonly histories = new Map<number, string>();
  private readonly subs = new Map<number, Set<(data: string) => void>>();
  private readonly opened = new Set<number>();
  private readonly pending = new Map<string, Pending>();
  // requests made while the socket is still connecting wait here for it to open
  private readonly waiting = new Set<(open: boolean) => void>();

  constructor(opts: MachineSocketOptions) {
    this.opts = opts;
    void this.connect();
  }

  // ---------- terminal ----------

  input(data: string, term = 1) {
    this.send({ t: "in", term, d: data });
  }

  resize(cols: number, rows: number, term = 1) {
    this.sizes.set(term, { cols, rows });
    this.send({ t: "resize", term, cols, rows });
  }

  subscribe(fn: (data: string) => void, term = 1) {
    const history = this.histories.get(term);
    if (history) fn(history);
    let set = this.subs.get(term);
    if (!set) this.subs.set(term, (set = new Set()));
    set.add(fn);
    this.openTerm(term);
    return () => { set.delete(fn); };
  }

  closeTerm(term: number) {
    this.opened.delete(term);
    this.histories.delete(term);
    this.subs.delete(term);
    this.send({ t: "term.close", term });
  }

  /** Shell 1 comes with the socket; another is asked for once, and again after a reconnect or an exit. */
  private openTerm(term: number) {
    if (this.opened.has(term)) return;
    this.opened.add(term);
    if (term === 1) return;
    const size = this.sizes.get(term);
    this.send({ t: "term.open", term, ...(size ?? {}) });
  }

  // ---------- files and scripts ----------

  async list(path: string): Promise<FsEntry[]> {
    const r = await this.fs({ op: "list", path });
    return (r.entries as FsEntry[] | undefined) ?? [];
  }

  async read(path: string): Promise<FsFile> {
    const r = await this.fs({ op: "read", path });
    return { content: typeof r.content === "string" ? r.content : "", writable: r.writable !== false };
  }

  async write(path: string, content: string) {
    await this.fs({ op: "write", path, content });
  }

  async mkdir(path: string) {
    await this.fs({ op: "mkdir", path });
  }

  async rename(path: string, to: string) {
    await this.fs({ op: "rename", path, to });
  }

  async remove(path: string) {
    await this.fs({ op: "delete", path });
  }

  exec(script: string, label: string): Promise<ExecResult> {
    return this.request({ t: "exec", script, label }, EXEC_TIMEOUT_MS, () => new MachineExecError("TIMEOUT"), () => new MachineExecError("CLOSED")).then((r) => {
      if (typeof r.error === "string") throw new MachineExecError(r.error === "FORBIDDEN" ? "FORBIDDEN" : "TIMEOUT");
      return { exitCode: Number(r.exitCode ?? 1), timeMs: Number(r.timeMs ?? 0), output: typeof r.output === "string" ? r.output : "" };
    });
  }

  // ---------- lifecycle ----------

  retry() {
    if (this.state !== "lost" || this.stopped) return;
    this.attempts = 0;
    void this.connect();
  }

  close() {
    this.stopped = true;
    this.clearTimers();
    this.ws?.close();
    this.ws = null;
    this.failPending();
    this.subs.clear();
  }

  private set(state: LinkState) {
    if (this.state === state) return;
    this.state = state;
    if (state === "open" || state === "lost" || state === "ended") {
      for (const wake of [...this.waiting]) wake(state === "open");
      this.waiting.clear();
    }
    this.opts.onState(state);
  }

  /** Resolves true once the socket is open, false if it is lost or ended first or `timeoutMs` passes. */
  private whenOpen(timeoutMs: number): Promise<boolean> {
    if (this.ws?.readyState === WebSocket.OPEN) return Promise.resolve(true);
    if (this.state === "lost" || this.state === "ended") return Promise.resolve(false);
    return new Promise((resolve) => {
      const wake = (open: boolean) => { window.clearTimeout(timer); this.waiting.delete(wake); resolve(open); };
      const timer = window.setTimeout(() => wake(false), timeoutMs);
      this.waiting.add(wake);
    });
  }

  private clearTimers() {
    if (this.retryTimer !== null) window.clearTimeout(this.retryTimer);
    if (this.pingTimer !== null) window.clearInterval(this.pingTimer);
    this.retryTimer = null;
    this.pingTimer = null;
  }

  private emit(data: string, term = 1) {
    this.histories.set(term, ((this.histories.get(term) ?? "") + data).slice(-HISTORY_CHARS));
    this.subs.get(term)?.forEach((fn) => fn(data));
  }

  /** A link-wide note (reconnecting, lost) goes to every terminal that is open. */
  private note(data: string) {
    const terms = new Set([1, ...this.opened]);
    terms.forEach((term) => this.emit(data, term));
  }

  private async connect() {
    if (this.stopped) return;
    this.set(this.attempts === 0 ? "connecting" : "reconnecting");
    let ticket: LabSessionTicket;
    try {
      ticket = await this.opts.ticket();
    } catch (error) {
      if (this.stopped) return;
      if (this.opts.refused(error)) this.set("lost");
      else this.again();
      return;
    }
    if (this.stopped) return;
    this.opts.onTicket?.(ticket);
    const ws = new WebSocket(ticket.socketUrl);
    this.ws = ws;
    ws.onopen = () => {
      if (this.ws !== ws) return;
      this.attempts = 0;
      this.set("open");
      // the runner opened shell 1; the others are asked for again, each with its size
      const wanted = [...this.opened];
      this.opened.clear();
      this.opened.add(1);
      const one = this.sizes.get(1);
      if (one) this.send({ t: "resize", term: 1, ...one });
      wanted.filter((term) => term !== 1 && this.subs.get(term)?.size).forEach((term) => this.openTerm(term));
      this.pingTimer = window.setInterval(() => this.send({ t: "ping" }), PING_MS);
    };
    ws.onmessage = (e) => { if (this.ws === ws && typeof e.data === "string") this.onFrame(e.data); };
    ws.onclose = () => { if (this.ws === ws) this.dropped(); };
  }

  private onFrame(text: string) {
    let f: Record<string, unknown>;
    try {
      f = JSON.parse(text) as Record<string, unknown>;
    } catch {
      return;
    }
    switch (f.t) {
      case "out":
        if (typeof f.d === "string") this.emit(f.d, termOf(f));
        break;
      case "exit": {
        // the shell ended: one that is still shown gets a fresh shell, as an IDE's terminal does
        const term = termOf(f);
        if (!this.opened.has(term) && term !== 1) break;
        this.emit(dim(this.opts.notes.exited), term);
        this.opened.delete(term);
        if (this.subs.get(term)?.size) {
          this.opened.add(term);
          this.send({ t: "term.open", term, ...(this.sizes.get(term) ?? {}) });
        }
        break;
      }
      case "term.open":
        // LIMIT or FAILED: the runner keeps no shell under this number
        if (f.ok !== true) this.opened.delete(termOf(f));
        break;
      case "fs":
      case "exec": {
        const id = typeof f.id === "string" ? f.id : "";
        const p = this.pending.get(id);
        if (!p) break;
        this.pending.delete(id);
        window.clearTimeout(p.timer);
        p.resolve(f);
        break;
      }
      case "session": {
        const frame: SessionFrame = { status: f.status === "ENDED" ? "ENDED" : "READY", expiresAt: typeof f.expiresAt === "string" ? f.expiresAt : null, endReason: (f.endReason as LabSessionEndReason | null) ?? null };
        if (frame.status === "ENDED") {
          this.stopped = true;
          this.clearTimers();
          this.set("ended");
        }
        this.opts.onSession(frame);
        break;
      }
      default:
        break;
    }
  }

  /** The socket closed, by the runner, by a drop or after `exit`. */
  private dropped() {
    this.ws = null;
    if (this.pingTimer !== null) window.clearInterval(this.pingTimer);
    this.pingTimer = null;
    this.failPending();
    if (!this.stopped) this.again();
  }

  private again() {
    this.attempts += 1;
    if (this.attempts > MAX_ATTEMPTS) {
      this.note(dim(this.opts.notes.lost));
      this.set("lost");
      return;
    }
    this.set("reconnecting");
    if (this.attempts === 2) this.note(dim(this.opts.notes.reconnecting));
    // the first retry is at once (an exited shell), then 1 s, 2 s, 4 s … up to 10 s
    const delay = this.attempts === 1 ? 0 : Math.min(10_000, 1000 * 2 ** (this.attempts - 2));
    this.retryTimer = window.setTimeout(() => { this.retryTimer = null; void this.connect(); }, delay);
  }

  private send(frame: Record<string, unknown>) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(frame));
  }

  private fs(body: Record<string, unknown>): Promise<Record<string, unknown>> {
    return this.request({ t: "fs", ...body }, FS_TIMEOUT_MS, () => new MachineFsError("TIMEOUT"), () => new MachineFsError("CLOSED")).then((r) => {
      if (r.ok !== true) {
        const code = String(r.error ?? "FAILED") as FsErrorCode;
        throw new MachineFsError(["NOT_FOUND", "DENIED", "TOO_LARGE", "BINARY", "OUTSIDE"].includes(code) ? code : "FAILED");
      }
      return r;
    });
  }

  private async request(frame: Record<string, unknown>, timeoutMs: number, onTimeout: () => Error, closed: () => Error): Promise<Record<string, unknown>> {
    if (!(await this.whenOpen(Math.min(timeoutMs, FS_TIMEOUT_MS)))) throw closed();
    const id = `r${++this.serial}`;
    return new Promise((resolve, reject) => {
      const timer = window.setTimeout(() => { this.pending.delete(id); reject(onTimeout()); }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer, closed });
      this.send({ ...frame, id });
    });
  }

  private failPending() {
    this.pending.forEach((p) => { window.clearTimeout(p.timer); p.reject(p.closed()); });
    this.pending.clear();
  }
}
