import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { useAuthStore } from "@/features/auth";
import { AssistantApi } from "@/shared/api/endpoints/assistant-api";
import { toApiError } from "@/shared/api/errors";
import { isPreviewFrame, previewProposal } from "@/shared/config/preview";
import { useToastStore } from "@/shared/stores/toast-store";
import type { AssistantTurnStatus } from "@/shared/types";
import { useAgentStore } from "./store";

/** Where a turn was asked: the dock (on any page), or the path workspace, which holds its own conversation. */
export type TurnOrigin = "dock" | "workspace";

type Watched = { turnId: string; sessionId: string; origin: TurnOrigin; at: number };

const KEY = "cinx.assistant.watched";
const POLL_MS = 5000;
// the longest turn runs 300 s and a lost one ends at the server's next start; after this it is no longer waited for
const GIVE_UP_MS = 30 * 60_000;

// turns a mounted, visible view is following: the watcher leaves those to it
const followed = new Set<string>();
// a preview frame keeps its list in memory: frames on one board share the storage
let previewList: Watched[] | null = null;

function read(): Watched[] {
  if (import.meta.env.DEV && isPreviewFrame()) {
    previewList ??= previewProposal("job-toast") ? [{ turnId: "t-job", sessionId: "s-draft", origin: "workspace", at: Date.now() }] : [];
    return previewList;
  }
  try {
    const list = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function write(list: Watched[]) {
  if (import.meta.env.DEV && isPreviewFrame()) {
    previewList = list;
    return;
  }
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // storage blocked: a turn left behind is not announced later
  }
}

/** Remember a running turn, so its end is announced even after the page, the dock or the tab is gone. */
export function watchTurn(turn: Omit<Watched, "at">) {
  write([...read().filter((w) => w.turnId !== turn.turnId), { ...turn, at: Date.now() }]);
}

export function unwatchTurn(turnId: string) {
  write(read().filter((w) => w.turnId !== turnId));
}

/** A view shows this turn as it streams; while it does, nothing else announces it. */
export function followTurn(turnId: string, following: boolean) {
  if (following) followed.add(turnId);
  else followed.delete(turnId);
}

/**
 * Announces turns that ended while nobody was looking: polls each watched turn and, once it ended, shows a toast that
 * opens its result (a path draft) or its conversation. Mounted once, by the dock.
 */
export function useTurnWatcher() {
  const { t } = useTranslation("assistant");
  const signedIn = useAuthStore((s) => s.status === "authenticated");
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const latest = useRef({ t, navigate, pathname });
  useEffect(() => {
    latest.current = { t, navigate, pathname };
  }, [t, navigate, pathname]);

  useEffect(() => {
    if (!signedIn) return;
    let busy = false;
    let stopped = false;
    const tick = async () => {
      if (busy) return;
      busy = true;
      try {
        for (const watched of read()) {
          if (followed.has(watched.turnId)) continue;
          if (Date.now() - watched.at > GIVE_UP_MS) {
            unwatchTurn(watched.turnId);
            continue;
          }
          let status: AssistantTurnStatus;
          try {
            status = await AssistantApi.turn(watched.turnId);
          } catch (error) {
            // gone (deleted, another account): nothing to announce; anything else is tried on the next tick
            if (toApiError(error)?.status === 404) unwatchTurn(watched.turnId);
            continue;
          }
          if (stopped || status.status === "RUNNING" || followed.has(watched.turnId)) continue;
          // another tick (or tab) may have announced it while this one waited
          if (!read().some((w) => w.turnId === watched.turnId)) continue;
          unwatchTurn(watched.turnId);
          announce(status, watched, latest.current);
        }
      } finally {
        busy = false;
      }
    };
    void tick();
    const timer = window.setInterval(() => void tick(), POLL_MS);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [signedIn]);
}

function announce(
  status: AssistantTurnStatus,
  watched: Watched,
  { t, navigate, pathname }: { t: (key: string, options?: Record<string, unknown>) => string; navigate: (to: string) => void; pathname: string },
) {
  if (status.errorCode === "CANCELLED") return;
  const addToast = useToastStore.getState().addToast;
  const workspace = `/learning-paths/workspace/${status.sessionId}`;
  const openChat = {
    label: t("jobs.openChat"),
    onClick: () => (watched.origin === "workspace" ? navigate(workspace) : useAgentStore.getState().showSession(status.sessionId)),
  };
  const draft = status.result?.kind === "path_draft" ? status.result : null;
  // every phase filled: the path is ready even when the last answer did not make it (a deadline while writing it)
  if (draft && (status.status === "COMPLETED" || draft.complete)) {
    // the learner is already looking at it
    if (pathname === workspace) return;
    const text = t("jobs.pathReadyText", { title: draft.title ?? "", phases: draft.phases, lessons: draft.lessons });
    addToast(text, "success", t("jobs.pathReady"), 0, { label: t("link.openDraft"), onClick: () => navigate(workspace) });
  } else if (status.status === "COMPLETED") {
    addToast(status.sessionTitle ?? "", "info", t("jobs.answered"), 0, openChat);
  } else if (draft || status.capabilityId === "learner.learning_path") {
    addToast(t("jobs.pathFailedText"), "error", t("jobs.pathFailed"), 0, openChat);
  } else {
    addToast(status.sessionTitle ?? "", "error", t("jobs.failed"), 0, openChat);
  }
}
