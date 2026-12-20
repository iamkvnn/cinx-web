import { useSyncExternalStore } from "react";
import { CoursePresignedUrlApi } from "@/shared/api/endpoints/course-api";
import { isAbortError, putWithProgress } from "@/shared/lib/presigned-upload";

export type UploadKind = "video" | "article" | "image" | "promo" | "attachment";
export type UploadStatus = "queued" | "uploading" | "linking" | "done" | "error";

export interface UploadJob {
  id: string;
  name: string;
  kind: UploadKind;
  /** the lesson the file belongs to; a course image or the intro video has none */
  lessonId?: string;
  lessonTitle?: string;
  loaded: number;
  total: number;
  status: UploadStatus;
  /** which half failed: the transfer ("mạng bị ngắt ở 42%") or attaching the file to the lesson */
  failedAt?: "upload" | "link";
  /** when the transfer began, for the "còn ~40 giây" estimate */
  startedAt?: number;
}

export interface UploadRequest {
  file: File;
  kind: UploadKind;
  lessonId?: string;
  lessonTitle?: string;
  /** after S3 has the file: attach it (POST or PUT the content, link the image …); a rejection keeps the job for "Thử lại" */
  link: (fileKey: string) => Promise<void>;
}

interface Runtime {
  request: UploadRequest;
  controller?: AbortController;
  /** kept when the transfer succeeded and only the link failed, so "Thử lại" does not upload twice */
  fileKey?: string;
}

const CONCURRENCY = 2;

/** Queue of presigned S3 uploads, two at a time, that outlives the lesson that started it; failures stay for retry. */
export class UploadStore {
  private listeners = new Set<() => void>();
  private runtime = new Map<string, Runtime>();
  private snapshot: UploadJob[] = [];
  private seq = 0;
  private lastEmit = 0;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = () => this.snapshot;

  private emit() {
    this.lastEmit = Date.now();
    this.listeners.forEach((l) => l());
  }

  private patch(id: string, change: Partial<UploadJob>, throttle = false) {
    const index = this.snapshot.findIndex((j) => j.id === id);
    if (index < 0) return;
    const next = this.snapshot.slice();
    next[index] = { ...next[index], ...change };
    this.snapshot = next;
    // progress events arrive many times a second: repaint at most every 120 ms
    if (!throttle || Date.now() - this.lastEmit > 120) this.emit();
  }

  start = (request: UploadRequest) => {
    const id = `up-${++this.seq}`;
    this.runtime.set(id, { request });
    this.snapshot = [
      ...this.snapshot,
      { id, name: request.file.name, kind: request.kind, lessonId: request.lessonId, lessonTitle: request.lessonTitle, loaded: 0, total: request.file.size, status: "queued" },
    ];
    this.emit();
    this.pump();
    return id;
  };

  /** Aborts a queued or transferring upload. Linking has started and cannot be cancelled. */
  cancel = (id: string) => {
    if (this.snapshot.find((job) => job.id === id)?.status === "linking") return;
    const runtime = this.runtime.get(id);
    runtime?.controller?.abort();
    this.runtime.delete(id);
    this.snapshot = this.snapshot.filter((j) => j.id !== id);
    this.emit();
    this.pump();
  };

  retry = (id: string) => {
    const job = this.snapshot.find((j) => j.id === id);
    if (!job || job.status !== "error") return;
    this.patch(id, { status: "queued", failedAt: undefined, ...(this.runtime.get(id)?.fileKey ? {} : { loaded: 0 }) });
    this.pump();
  };

  /** Drops the finished rows from the tray. */
  clearDone = () => {
    const done = this.snapshot.filter((j) => j.status === "done");
    done.forEach((j) => this.runtime.delete(j.id));
    this.snapshot = this.snapshot.filter((j) => j.status !== "done");
    this.emit();
  };

  /** Aborts everything (the editor is closing). */
  dispose = () => {
    this.runtime.forEach((r) => r.controller?.abort());
    this.runtime.clear();
    this.snapshot = [];
    this.emit();
  };

  private pump() {
    const running = this.snapshot.filter((j) => j.status === "uploading" || j.status === "linking").length;
    const queued = this.snapshot.filter((j) => j.status === "queued");
    for (const job of queued.slice(0, Math.max(0, CONCURRENCY - running))) void this.run(job.id);
  }

  private async run(id: string) {
    const runtime = this.runtime.get(id);
    if (!runtime) return;
    const { request } = runtime;
    try {
      if (!runtime.fileKey) {
        const controller = new AbortController();
        runtime.controller = controller;
        this.patch(id, { status: "uploading", loaded: 0, startedAt: Date.now() });
        const contentType = request.file.type || "application/octet-stream";
        const signed = await CoursePresignedUrlApi.getPresignedUrl({ fileName: request.file.name, contentType });
        if (!this.runtime.has(id) || controller.signal.aborted) return;
        const url = signed.data?.presignedUrl;
        const key = signed.data?.fileKey;
        if (!url || !key) throw new Error(signed.message || "Could not prepare file upload.");
        await putWithProgress(url, request.file, {
          signal: controller.signal,
          onProgress: (loaded, total) => this.patch(id, { loaded, total }, true),
        });
        if (!this.runtime.has(id) || controller.signal.aborted) return;
        runtime.fileKey = key;
      }
      if (!this.runtime.has(id)) return;
      this.patch(id, { status: "linking", loaded: request.file.size, total: request.file.size });
      await request.link(runtime.fileKey);
      if (this.runtime.has(id)) this.patch(id, { status: "done" });
    } catch (error) {
      if (isAbortError(error) || !this.runtime.has(id)) return;
      this.patch(id, { status: "error", failedAt: runtime.fileKey ? "link" : "upload" });
    } finally {
      this.pump();
    }
  }
}

export function useUploadJobs(store: UploadStore) {
  return useSyncExternalStore(store.subscribe, store.getSnapshot);
}

export const percentOf = (job: Pick<UploadJob, "loaded" | "total">) => (job.total > 0 ? Math.min(100, Math.floor((job.loaded / job.total) * 100)) : 0);
