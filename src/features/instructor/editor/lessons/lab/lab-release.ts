import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { LabRelease } from "@/shared/types/lab";
import { useEditor } from "../../editor-context";

/** A check that has an answer: passed or failed, not queued or running. */
export const checkDone = (status: string | undefined) => status === "PASSED" || status === "FAILED";

const POLL_MS = 700;
const POLLS = 120;

/** Reads the draft's check until it settles (about 84 s at most) and hands back the last answer. */
export async function settledCheck<V extends { status?: string }>(read: () => Promise<V | null>): Promise<V | null> {
  let last: V | null = null;
  for (let i = 0; i < POLLS; i++) {
    last = await read();
    if (!last || checkDone(last.status)) break;
    await new Promise((resolve) => window.setTimeout(resolve, POLL_MS));
  }
  return last;
}

interface LabReleaseOptions<V extends { status?: string; contentHash: string }> {
  /** Sends what is waiting to be saved. */
  flush: () => Promise<unknown>;
  /** Set by the studio when its last save failed: nothing is released on top of a failed save. */
  saveFailed: { current: boolean };
  /** The check the release rests on, read when the author asks. */
  readCheck: () => Promise<V | null>;
  onCheck: (check: V) => void;
  /** A further condition on a passed check, e.g. that it ran on the content just saved. */
  accept?: (check: V) => boolean;
  release: (contentHash: string) => Promise<LabRelease>;
  releases: () => Promise<LabRelease[] | undefined>;
  onReleases: (list: LabRelease[]) => void;
  /** The toast of a release, when it is not the usual "released version n". */
  toastKey?: (release: LabRelease) => string;
}

/**
 * Release, the same for every lab kind: flush, read the check, release the content that check passed, re-read the
 * releases and say so. The kinds differ only in how they read the check and what they tell the author.
 */
export function useLabRelease<V extends { status?: string; contentHash: string }>(options: LabReleaseOptions<V>) {
  const { toasts } = useEditor();
  const { t } = useTranslation("studio");
  return useMutation({
    mutationFn: async () => {
      await options.flush();
      if (options.saveFailed.current) throw new Error("save failed");
      const check = await options.readCheck();
      if (check) options.onCheck(check);
      if (check?.status !== "PASSED" || (options.accept && !options.accept(check))) throw new Error("check not passed");
      return options.release(check.contentHash);
    },
    onSuccess: async (released) => {
      options.onReleases((await options.releases()) ?? [released]);
      toasts.push({ text: t(options.toastKey?.(released) ?? "editor.lab.toast.released", { version: released.version }), tone: "info" });
    },
    onError: () => toasts.push({ text: t("editor.lab.toast.releaseFailed"), tone: "error" }),
  });
}
