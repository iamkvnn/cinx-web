import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { useToastStore } from "@/shared/stores/toast-store";
import { useMyPresenceCache, useSaveMyPresence } from "../api/presence";
import type { CampusHandle } from "../scene/engine";

export const STATUS_MAX = 60;
// the room takes one `status:set` per five seconds; a quicker second change goes through the API instead
const ROOM_GAP_MS = 5000;

/**
 * Saves the viewer's status and visibility. In a room the status goes as `status:set` (the room shows and stores it);
 * in the lobby, offline, or within five seconds of the last one, through `PUT /me/presence`, which reaches the room too.
 */
export function useStatusSave(handle: CampusHandle | null) {
  const { t } = useTranslation("campus");
  const toast = useToastStore((s) => s.addToast);
  const save = useSaveMyPresence();
  const remember = useMyPresenceCache();
  const last = useRef(0);
  return {
    pending: save.isPending,
    status(raw: string) {
      const text = raw.replace(/\s+/g, " ").trim().slice(0, STATUS_MAX);
      const done = () => toast(t(text ? "status.saved" : "status.cleared"), "success");
      const now = Date.now();
      if (handle?.online && now - last.current >= ROOM_GAP_MS) {
        last.current = now;
        handle.setStatus(text);
        remember({ status: text });
        return done();
      }
      handle?.setStatus(text, false);
      save.mutate({ status: text }, { onSuccess: done, onError: () => toast(t("status.failed"), "error") });
    },
    hidden(on: boolean) {
      save.mutate({ hidden: on }, { onError: () => toast(t("status.hideFailed"), "error") });
    },
  };
}
