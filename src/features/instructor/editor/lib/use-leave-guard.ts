import { useEffect } from "react";
import { useBlocker } from "react-router";

/** Asks before leaving with unsaved work; in-app navigation only when stuck, as a pending save is flushed on exit. */
export function useLeaveGuard({ dirty, stuck, message }: { dirty: boolean; stuck: boolean; message: string }) {
  useEffect(() => {
    if (!dirty && !stuck) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty, stuck]);

  const blocker = useBlocker(({ currentLocation, nextLocation }) => stuck && currentLocation.pathname !== nextLocation.pathname);

  useEffect(() => {
    if (blocker.state !== "blocked") return;
    if (window.confirm(message)) blocker.proceed();
    else blocker.reset();
  }, [blocker, message]);
}
