import { useMutation, useQueryClient, type InfiniteData, type QueryClient, type QueryKey } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { FriendsApi } from "@/shared/api/endpoints/friends-api";
import { toApiError } from "@/shared/api/errors";
import { useConfirmStore } from "@/shared/stores/confirm-store";
import { useToastStore } from "@/shared/stores/toast-store";
import type { FriendPage, FriendRelation, FriendRelations, FriendRequest, FriendRequestDirection } from "@/shared/types/friends";
import { friendKeys } from "./queries";

/** Who an action is about; the name is for the toast. */
export type FriendTarget = { userId: string; name: string; avatarUrl?: string | null };
/** An open request and the other person on it. */
export type RequestTarget = FriendTarget & { id: string };

type Action = "send" | "accept" | "decline" | "cancel" | "unfriend";
type Snapshot = [QueryKey, unknown][];

async function snapshot(client: QueryClient): Promise<Snapshot> {
  await client.cancelQueries({ queryKey: friendKeys.all });
  return client.getQueriesData({ queryKey: friendKeys.all });
}

function restore(client: QueryClient, saved: Snapshot | undefined) {
  saved?.forEach(([key, data]) => client.setQueryData(key, data));
}

/** Every cached relations map that holds this user now says `relation`. */
function setRelation(client: QueryClient, userId: string, relation: FriendRelation) {
  client.setQueriesData<FriendRelations>({ queryKey: friendKeys.relationsRoot }, (map) =>
    map && userId in map ? { ...map, [userId]: relation } : map,
  );
}

function dropRequest(client: QueryClient, direction: FriendRequestDirection, id: string) {
  client.setQueryData<FriendRequest[]>(friendKeys.requests(direction), (list) => list?.filter((r) => r.id !== id));
}

function editFriends(client: QueryClient, edit: (page: FriendPage, index: number) => FriendPage) {
  client.setQueryData<InfiniteData<FriendPage, string | null>>(friendKeys.list, (data) =>
    data ? { ...data, pages: data.pages.map((page, index) => edit(page, index)) } : data,
  );
}

function addFriend(client: QueryClient, friend: FriendTarget) {
  const row = { userId: friend.userId, name: friend.name, avatarUrl: friend.avatarUrl ?? null, since: new Date().toISOString() };
  editFriends(client, (page, i) => (i === 0 && !page.items.some((f) => f.userId === friend.userId) ? { ...page, items: [row, ...page.items] } : page));
}

/** The toast for a failed action: the contract's limits by name, a vanished request, else the network. */
function errorText(error: unknown, action: Action, t: TFunction) {
  const api = toApiError(error);
  if (api?.status === 429) return t("friends:error.daily");
  if (api?.code === "FRIEND_LIMIT") return t("friends:error.limit");
  if (action === "send" && api?.status === 409) return t("friends:error.sendBlocked");
  if (action === "send" && api?.status === 404) return t("friends:error.noUser");
  if (action !== "send" && action !== "unfriend" && api?.status === 404) return t("friends:error.gone");
  return t(`friends:error.${action}`);
}

function useFriendMutation<V extends FriendTarget, R>(action: Action, call: (v: V) => Promise<R>, optimistic: (client: QueryClient, v: V) => void, done: (client: QueryClient, v: V, result: R, t: TFunction) => void) {
  const client = useQueryClient();
  const { t } = useTranslation("friends");
  const addToast = useToastStore((s) => s.addToast);
  return useMutation({
    mutationFn: call,
    onMutate: async (v: V) => {
      const saved = await snapshot(client);
      optimistic(client, v);
      return { saved };
    },
    onError: (error, _v, context) => {
      restore(client, context?.saved);
      addToast(errorText(error, action, t), "error");
    },
    onSuccess: (result, v) => done(client, v, result, t),
    onSettled: () => client.invalidateQueries({ queryKey: friendKeys.all }),
  });
}

/** "Kết bạn": shows as sent at once; when that user had already asked, the two are friends straight away. */
export function useSendFriendRequest() {
  const addToast = useToastStore((s) => s.addToast);
  return useFriendMutation<FriendTarget, Awaited<ReturnType<typeof FriendsApi.send>>>(
    "send",
    (v) => FriendsApi.send(v.userId),
    (client, v) => setRelation(client, v.userId, { state: "outgoing", requestId: null }),
    (client, v, result, t) => {
      const sent = result.data;
      if (sent?.status === "ACCEPTED") {
        setRelation(client, v.userId, { state: "friends", requestId: null });
        dropRequest(client, "incoming", sent.id);
        addFriend(client, v);
        addToast(t("toast.nowFriends", { name: v.name }), "success");
      } else {
        setRelation(client, v.userId, { state: "outgoing", requestId: sent?.id ?? null });
        addToast(t("toast.sent", { name: v.name }), "success");
      }
    },
  );
}

/** "Chấp nhận": the request leaves the list and the person joins the friends at once. */
export function useAcceptFriendRequest() {
  const addToast = useToastStore((s) => s.addToast);
  return useFriendMutation<RequestTarget, unknown>(
    "accept",
    (v) => FriendsApi.accept(v.id),
    (client, v) => {
      dropRequest(client, "incoming", v.id);
      setRelation(client, v.userId, { state: "friends", requestId: null });
      addFriend(client, v);
    },
    (_client, v, _r, t) => addToast(t("toast.nowFriends", { name: v.name }), "success"),
  );
}

/** "Từ chối": silent to the sender. */
export function useDeclineFriendRequest() {
  const addToast = useToastStore((s) => s.addToast);
  return useFriendMutation<RequestTarget, unknown>(
    "decline",
    (v) => FriendsApi.decline(v.id),
    (client, v) => {
      dropRequest(client, "incoming", v.id);
      setRelation(client, v.userId, { state: "none", requestId: null });
    },
    (_client, v, _r, t) => addToast(t("toast.declined", { name: v.name }), "info"),
  );
}

/** Takes back a request I sent. */
export function useCancelFriendRequest() {
  const addToast = useToastStore((s) => s.addToast);
  return useFriendMutation<RequestTarget, unknown>(
    "cancel",
    (v) => FriendsApi.cancel(v.id),
    (client, v) => {
      dropRequest(client, "outgoing", v.id);
      setRelation(client, v.userId, { state: "none", requestId: null });
    },
    (_client, v, _r, t) => addToast(t("toast.cancelled", { name: v.name }), "info"),
  );
}

/** "Huỷ kết bạn" after a confirm; the other person is not told. `ask` resolves once the answer is known. */
export function useUnfriend() {
  const addToast = useToastStore((s) => s.addToast);
  const confirm = useConfirmStore((s) => s.confirm);
  const { t } = useTranslation("friends");
  const mutation = useFriendMutation<FriendTarget, unknown>(
    "unfriend",
    (v) => FriendsApi.unfriend(v.userId),
    (client, v) => {
      editFriends(client, (page) => ({ ...page, items: page.items.filter((f) => f.userId !== v.userId) }));
      setRelation(client, v.userId, { state: "none", requestId: null });
    },
    (_client, v, _r, tt) => addToast(tt("toast.unfriended", { name: v.name }), "info"),
  );
  async function ask(friend: FriendTarget) {
    const ok = await confirm({
      title: t("confirm.unfriendTitle", { name: friend.name }),
      message: t("confirm.unfriendText", { name: friend.name }),
      confirmText: t("confirm.unfriendOk"),
      cancelText: t("confirm.keep"),
      type: "danger",
    });
    if (ok) mutation.mutate(friend);
  }
  return { ...mutation, ask };
}
