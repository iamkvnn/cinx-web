import { Clock, UserCheck, UserPlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { selectUserId, useAuthStore } from "@/features/auth";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/Button";
import { useAcceptFriendRequest, useCancelFriendRequest, useDeclineFriendRequest, useSendFriendRequest, useUnfriend } from "../api/mutations";
import { useFriendRelations } from "../api/queries";

interface FriendButtonProps {
  userId: string;
  name: string;
  avatarUrl?: string | null;
  className?: string;
}

/**
 * The friend action for one person, by where the viewer stands with them: "Kết bạn"; "Đã gửi lời mời" with "Huỷ";
 * "Chấp nhận" · "Từ chối"; or "Bạn bè" with "Huỷ kết bạn" behind a confirm. Nothing for the viewer themself.
 */
export function FriendButton({ userId, name, avatarUrl, className }: FriendButtonProps) {
  const { t } = useTranslation("friends");
  const me = useAuthStore(selectUserId);
  const relations = useFriendRelations(userId && userId !== me ? [userId] : []);
  const send = useSendFriendRequest();
  const accept = useAcceptFriendRequest();
  const decline = useDeclineFriendRequest();
  const cancel = useCancelFriendRequest();
  const unfriend = useUnfriend();
  if (!userId || userId === me) return null;

  const relation = relations.data?.[userId];
  const target = { userId, name, avatarUrl };
  const busy = send.isPending || accept.isPending || decline.isPending || cancel.isPending || unfriend.isPending;
  const row = cn("flex flex-wrap items-center gap-2", className);
  const status = "inline-flex items-center gap-1.5 text-sm font-semibold [&_svg]:size-4";

  if (!relation) {
    // unknown (loading, or the lookup failed): offer the request anyway, the server has the last word
    return (
      <div className={row}>
        <Button size="sm" variant="soft" loading={relations.isFetching} aria-label={t("button.addLabel", { name })} onClick={() => send.mutate(target)}>
          <UserPlus aria-hidden />{t("button.add")}
        </Button>
      </div>
    );
  }

  const id = relation.requestId;
  switch (relation.state) {
    case "outgoing":
      return (
        <div className={row}>
          <span className={cn(status, "text-fg-muted")}><Clock aria-hidden />{t("button.sent")}</span>
          <Button size="sm" variant="ghost" disabled={!id || busy} aria-label={t("button.cancelLabel", { name })} onClick={() => id && cancel.mutate({ ...target, id })}>
            {t("button.cancel")}
          </Button>
        </div>
      );
    case "incoming":
      return (
        <div className={row}>
          <Button size="sm" disabled={!id || busy} aria-label={t("button.acceptLabel", { name })} onClick={() => id && accept.mutate({ ...target, id })}>
            <UserCheck aria-hidden />{t("button.accept")}
          </Button>
          <Button size="sm" variant="ghost" disabled={!id || busy} aria-label={t("button.declineLabel", { name })} onClick={() => id && decline.mutate({ ...target, id })}>
            {t("button.decline")}
          </Button>
        </div>
      );
    case "friends":
      return (
        <div className={row}>
          <span className={cn(status, "text-ok-strong")}><UserCheck aria-hidden />{t("button.friends")}</span>
          <Button size="sm" variant="ghost" disabled={busy} aria-label={t("button.unfriendLabel", { name })} onClick={() => void unfriend.ask(target)}>
            {t("button.unfriend")}
          </Button>
        </div>
      );
    default:
      return (
        <div className={row}>
          <Button size="sm" variant="soft" loading={send.isPending} aria-label={t("button.addLabel", { name })} onClick={() => send.mutate(target)}>
            <UserPlus aria-hidden />{t("button.add")}
          </Button>
        </div>
      );
  }
}
