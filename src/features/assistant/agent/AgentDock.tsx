import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router";
import { AssistantApi } from "@/shared/api/endpoints/assistant-api";
import { toApiError } from "@/shared/api/errors";
import { selectUserId, selectCanUseAssistant, selectCanUseInstructorAssistant, useAuthStore } from "@/features/auth";
import { isPreviewFrame, previewProposal } from "@/shared/config/preview";
import { ResizeHandle } from "./ResizeHandle";
import { CourseScope, type CourseExtras } from "@/features/instructor/companion/CourseScope";
import { cn } from "@/shared/lib/utils";
import type { AssistantPlacement } from "@/shared/types";
import { AssistantFab } from "../components/AssistantFab";
import { useLauncherStore } from "../lib/launcher-store";
import { useAssistantTurn } from "../useAssistantTurn";
import { AgentChat } from "../lazy";
import { quickAsksFor } from "./asks";
import { useAttachable } from "./attachable";
import { AGENT_SESSION_KEY, useAgentStore, type AgentPageInfo } from "./store";
import { useTurnWatcher } from "./watch";

// pages with no assistant: checkout and sign-in stay focused, the workspace carries its own chat, the campus world
// fills the window, dev tools have none
const NONE = ["/checkout", "/cart", "/login", "/register", "/auth", "/onboarding", "/learning-paths/workspace", "/campus", "/dev"];

function storedSession(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function useMedia(query: string) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const list = window.matchMedia(query);
    const onChange = () => setMatches(list.matches);
    list.addEventListener("change", onChange);
    return () => list.removeEventListener("change", onChange);
  }, [query]);
  return matches;
}

/** Whether the phone tab bar is on screen (`BottomNav` marks the body), so the dock knows if it needs its own button. */
function useBottomNav() {
  const [on, setOn] = useState(() => document.body.hasAttribute("data-bottom-nav"));
  useEffect(() => {
    const check = () => setOn(document.body.hasAttribute("data-bottom-nav"));
    const observer = new MutationObserver(check);
    observer.observe(document.body, { attributes: true, attributeFilter: ["data-bottom-nav"] });
    // the tab bar may have marked the body before this observer existed: child effects run first
    check();
    return () => observer.disconnect();
  }, []);
  return on;
}

/** A page that registered nothing still gets the assistant: the learner's general one, or the Studio's. */
function fallbackPage(pathname: string): AgentPageInfo {
  const title = document.title.replace(/\|\s*Cinx\s*$/, "").trimEnd();
  return {
    placement: pathname.startsWith("/instructor") ? "instructor_studio" : "home",
    pageName: title || "cinx",
    context: () => ({}),
    attachable: [],
  };
}

/**
 * Wraps every route: the one assistant, docked beside the page as a soft column that keeps the page usable and the
 * conversation going across pages (ui-spec "Agent chat panel"). Full screen on a phone.
 */
export function AgentDock({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const registered = useAgentStore((s) => s.page);
  const off = NONE.some((prefix) => pathname.startsWith(prefix));
  const page = off || registered?.off ? null : registered ?? fallbackPage(pathname);
  const instructor = page?.placement.startsWith("instructor_") ?? false;
  const allowed = useAuthStore((s) => s.status === "authenticated" && (instructor ? selectCanUseInstructorAssistant(s) : selectCanUseAssistant(s)));
  // turns that end while nobody looks are announced on any page, with or without the dock
  useTurnWatcher();
  if (!page || !allowed) return <>{children}</>;
  return <Dock page={page}>{children}</Dock>;
}

function Dock({ page, children }: { page: AgentPageInfo; children: ReactNode }) {
  const wide = useMedia("(min-width: 768px)");
  // below xl the page keeps its own layout (its breakpoints follow the screen, not the space left), so the column floats
  const floats = useMedia("(max-width: 1279px)");
  const bottomNav = useBottomNav();
  const open = useAgentStore((s) => s.open);
  const setOpenSaved = useAgentStore((s) => s.setOpen);
  const width = useAgentStore((s) => s.width);
  const [dragging, setDragging] = useState(false);
  const pendingAsk = useAgentStore((s) => s.pendingAsk);
  const pendingAttach = useAgentStore((s) => s.pendingAttach);
  const host = useAgentStore((s) => s.host);
  const [shown, setShown] = useState(open);
  if (open && !shown) setShown(true);
  useEffect(() => {
    if (open) return;
    const timer = window.setTimeout(() => setShown(false), 320);
    return () => window.clearTimeout(timer);
  }, [open]);
  const pageRef = useRef(page);
  useEffect(() => {
    pageRef.current = page;
  });

  const placement: AssistantPlacement = page.placement;
  const turn = useAssistantTurn({
    placement,
    context: () => pageRef.current.context(),
    surface: placement.startsWith("instructor_") ? undefined : placement === "lesson_player" || placement === "lab_player" ? "tutor" : "drawer",
    origin: "dock",
    // a closed dock is not looking: a turn that ends then is announced by a toast
    isVisible: () => useAgentStore.getState().open,
  });

  const persona = placement.startsWith("instructor_") ? "instructor" : "learner";
  const userId = useAuthStore(selectUserId);
  const pageContext = page.context();
  const courseId = persona === "instructor" || placement === "lesson_player" ? pageContext.courseId : undefined;
  const scopeId = placement === "lab_player" || placement === "instructor_lesson_draft" ? pageContext.lessonId
    : placement === "instructor_grading" ? pageContext.submissionId
    : placement === "instructor_qna" ? pageContext.questionId : undefined;
  const scope = JSON.stringify([userId, persona, courseId || scopeId || persona === "instructor" ? placement : "general", courseId, scopeId]);
  const storageKey = AGENT_SESSION_KEY + "." + scope;
  const { newSession, openSession, sessionId } = turn;
  const preview = import.meta.env.DEV && isPreviewFrame();
  const restore = useRef<AbortController | null>(null);
  const activeScope = useRef<string | null>(null);
  const savedSession = useRef<string | null>(null);
  const coursePlacement = courseId || scopeId ? placement : undefined;
  const pendingSession = useAgentStore((s) => s.pendingSession);

  useEffect(() => {
    if (preview) {
      if (previewProposal("assistant-thread")) void openSession("s-agent");
      return;
    }
    const controller = new AbortController();
    restore.current = controller;
    const { signal } = controller;
    newSession();
    const resume = async () => {
      const saved = storedSession(storageKey);
      if (saved) {
        try {
          await openSession(saved, persona, courseId, signal);
          return;
        } catch (error) {
          if (signal.aborted || toApiError(error)?.status !== 404) throw error;
        }
      }
      if (!coursePlacement || signal.aborted) return;
      const { items } = await AssistantApi.sessions({ placement: coursePlacement, courseId, scopeId, limit: 1, signal });
      if (!signal.aborted && items[0]) await openSession(items[0].id, persona, courseId, signal);
    };
    void resume().catch(() => {
      // Preserve the selection on network failure; history can retry the lookup.
    });
    return () => controller.abort();
  }, [storageKey, courseId, scopeId, coursePlacement, persona, preview, openSession, newSession]);

  useEffect(() => {
    if (!pendingSession) return;
    restore.current?.abort();
    useAgentStore.setState({ pendingSession: null });
    void openSession(pendingSession.sessionId, persona, courseId).catch(() => undefined);
  }, [pendingSession, openSession, persona, courseId]);

  useEffect(() => {
    if (preview) return;
    if (activeScope.current !== storageKey) {
      activeScope.current = storageKey;
      savedSession.current = null;
      return; // The previous scope's id is still visible during this render.
    }
    if (sessionId === savedSession.current) return;
    savedSession.current = sessionId;
    try {
      if (sessionId) window.sessionStorage.setItem(storageKey, sessionId);
      else window.sessionStorage.removeItem(storageKey);
    } catch {
      // Storage disabled. The server still has the conversation.
    }
  }, [preview, sessionId, storageKey]);
  useEffect(() => {
    if (turn.running) restore.current?.abort();
  }, [turn.running]);

  // below md the tab bar's "Trợ lý" opens it (lib/launcher-store)
  useEffect(() => {
    const opener = () => setOpenSaved(true);
    useLauncherStore.getState().setOpen(opener);
    return () => {
      if (useLauncherStore.getState().open === opener) useLauncherStore.getState().setOpen(null);
    };
  }, [setOpenSaved]);

  // an open column (docked or floating) keeps the toasts beside it rather than over its composer
  useEffect(() => {
    if (!wide || !open) return;
    document.body.style.setProperty("--toast-right", `${width + 24}px`);
    return () => {
      document.body.style.removeProperty("--toast-right");
    };
  }, [wide, open, width]);

  const lessonId = placement === "instructor_course" ? page.context().lessonId : undefined;
  const attachable = useAttachable(page, open && !placement.startsWith("instructor_"));
  const chat = (extras: CourseExtras | null, dismiss: "collapse" | "close") => (
    <AgentChat
      key={storageKey}
      turn={turn}
      onNewSession={() => { restore.current?.abort(); newSession(); }}
      onPickSession={(id) => {
        restore.current?.abort();
        void openSession(id, persona, courseId).catch(() => undefined);
      }}
      placement={placement}
      pageName={extras?.pageName ?? page.pageName}
      quickAsks={extras ? [] : quickAsksFor(placement)}
      attachable={extras?.attachable ?? attachable}
      dismiss={dismiss}
      onClose={() => setOpenSaved(false)}
      onSeek={page.onSeek}
      onOpenQnA={page.onOpenQnA}
      ask={extras?.ask ?? pendingAsk}
      attach={pendingAttach}
      prefill={extras?.prefill}
      companion={extras?.companion}
      courseId={courseId}
      scopeId={scopeId}
      autoFocus={open}
    />
  );

  // a page that hosts the panel (the lab's CozX tab, the studio's right frame) gets it in place, with no column and no
  // button; the page's own wrapper stays as it is, or the page would remount and hand over a new host
  const hosted = wide && host;
  // where the draft panel must stop: the panel's own left edge
  const columnRight = !open ? 12 : hosted ? width + 24 : floats ? width + 16 : width;

  const render = (extras: CourseExtras | null) => {
    const placed = hosted ? createPortal(chat(extras, "close"), host) : null;

    if (wide && floats) {
      return (
        <>
          {children}
          {placed ?? (open ? (
            <div data-audit-overlay className="fixed bottom-2 right-2 top-2 z-overlay overflow-hidden rounded-xl shadow-lg ring-1 ring-line animate-drawer-in" style={{ width }}>
              {chat(extras, "close")}
            </div>
          ) : (
            <AssistantFab open={false} onClick={() => setOpenSaved(true)} />
          ))}
        </>
      );
    }

    if (!wide) {
      // full screen: the page behind is hidden and out of the tab order until the panel closes
      return (
        <>
          <div inert={open} className={cn(open && "invisible")}>{children}</div>
          {open ? <div className="fixed inset-0 z-overlay pb-safe animate-sheet-up">{chat(extras, "close")}</div> : null}
          {!open && !bottomNav ? <AssistantFab open={false} onClick={() => setOpenSaved(true)} /> : null}
        </>
      );
    }

    return (
      <>
        <div className="flex min-h-dvh">
          <div className="min-w-0 flex-1">{children}</div>
          {placed ?? <aside
            inert={!open}
            aria-hidden={!open || undefined}
            style={{ width: open ? width : 0 }}
            className={cn("sticky top-0 h-dvh shrink-0 overflow-hidden bg-canvas", !dragging && "transition-[width] duration-slow ease-standard motion-reduce:transition-none")}
          >
            <div className="relative h-full py-2 pl-3 pr-2" style={{ width }}>
              <ResizeHandle enabled={open} onDrag={setDragging} />
              <div className="h-full overflow-hidden rounded-xl shadow-md ring-1 ring-line">{shown ? chat(extras, "collapse") : null}</div>
            </div>
          </aside>}
        </div>
        {open || placed ? null : <AssistantFab open={false} onClick={() => setOpenSaved(true)} />}
      </>
    );
  };

  return (
    <CourseScope turn={turn} courseId={placement === "instructor_course" ? courseId : undefined} lessonId={lessonId} pendingAsk={pendingAsk} phone={!wide} columnRight={columnRight}>
      {render}
    </CourseScope>
  );
}
