import { useInfiniteQuery, useMutation, useQueries, useQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { CampusBoardApi } from "@/shared/api/endpoints/campus-board-api";
import { CourseQnAApi } from "@/shared/api/endpoints/social-api";
import { toApiError } from "@/shared/api/errors";
import type { ApiResponse } from "@/shared/types";
import type { BoardPlaceKind, BoardReportReason, BoardThread, BoardThreadPage, BoardThreadView } from "@/shared/types/campus-board";

/** The zone or club whose board is open. */
export interface BoardPlace {
  kind: BoardPlaceKind;
  id: string;
}

const KEY = ["campus", "board"] as const;
export const boardKeys = {
  all: KEY,
  courses: (zoneId: string) => [...KEY, "courses", zoneId] as const,
  unanswered: (courseId: string) => [...KEY, "unanswered", courseId] as const,
  threads: (place: BoardPlace) => [...KEY, "threads", place.kind, place.id] as const,
  thread: (threadId: string) => [...KEY, "thread", threadId] as const,
};

/** The envelope's data; an empty success is a failed call here. */
function data<T>(res: ApiResponse<T>): T {
  if (res.data === undefined || res.data === null) throw new Error("Empty campus response");
  return res.data;
}

/** The zone owner's courses as the viewer sees them; 502 means learning could not be read. */
export function useZoneCourses(zoneId: string | null, enabled = true) {
  return useQuery({
    queryKey: boardKeys.courses(zoneId ?? ""),
    queryFn: async ({ signal }) => data(await CampusBoardApi.zoneCourses(zoneId!, { signal })),
    enabled: enabled && !!zoneId,
    staleTime: 60_000,
  });
}

/** Questions still waiting for an instructor in each course, for the host: one row of the list carries the total. */
export function useUnansweredCounts(courseIds: string[], enabled: boolean) {
  const results = useQueries({
    queries: courseIds.map((courseId) => ({
      queryKey: boardKeys.unanswered(courseId),
      queryFn: async () => (await CourseQnAApi.getQuestions({ courseId, unanswered: true, page: 1, size: 1 })).meta?.totalElements ?? 0,
      enabled,
      staleTime: 60_000,
      retry: false,
    })),
  });
  return new Map(courseIds.map((id, i) => [id, results[i]?.data]));
}

/** The place's threads, pinned ones first, a page of 20 at a time. */
export function useThreads(place: BoardPlace | null, enabled = true) {
  return useInfiniteQuery({
    queryKey: boardKeys.threads(place ?? { kind: "zone", id: "" }),
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam, signal }) => data(await CampusBoardApi.threads(place!.kind, place!.id, pageParam, { signal })),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: enabled && !!place,
  });
}

/** One thread with its replies, oldest first, 30 at a time. */
export function useThread(threadId: string | null) {
  return useInfiniteQuery({
    queryKey: boardKeys.thread(threadId ?? ""),
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam, signal }) => data(await CampusBoardApi.thread(threadId!, pageParam, { signal })),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: !!threadId,
    retry: (n, error) => toApiError(error)?.status !== 404 && n < 2,
  });
}

/** Puts a changed thread into the place's list and its own view at once, before the refetch confirms it. */
function useSettleThread(place: BoardPlace) {
  const client = useQueryClient();
  return (thread: BoardThread | null, threadId: string) => {
    client.setQueryData<InfiniteData<BoardThreadPage>>(boardKeys.threads(place), (d) => d && {
      ...d,
      pages: d.pages.map((p) => ({ ...p, items: thread ? p.items.map((it) => (it.id === threadId ? { ...it, ...thread, body: it.body } : it)) : p.items.filter((it) => it.id !== threadId) })),
    });
    if (thread) {
      client.setQueryData<InfiniteData<BoardThreadView>>(boardKeys.thread(threadId), (d) => d && { ...d, pages: d.pages.map((p) => ({ ...p, thread: { ...p.thread, ...thread } })) });
    }
    return Promise.all([
      client.invalidateQueries({ queryKey: boardKeys.threads(place) }),
      thread ? client.invalidateQueries({ queryKey: boardKeys.thread(threadId) }) : Promise.resolve(),
    ]);
  };
}

export function useCreateThread(place: BoardPlace) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (body: { title: string; body: string }) => data(await CampusBoardApi.createThread(place.kind, place.id, body)),
    onSuccess: () => client.invalidateQueries({ queryKey: boardKeys.threads(place) }),
  });
}

export function useEditThread(place: BoardPlace, threadId: string) {
  const settle = useSettleThread(place);
  return useMutation({
    mutationFn: async (body: { title?: string; body?: string }) => data(await CampusBoardApi.editThread(threadId, body)),
    onSuccess: (thread) => settle(thread, threadId),
  });
}

export function useModerateThread(place: BoardPlace, threadId: string) {
  const settle = useSettleThread(place);
  return useMutation({
    mutationFn: async (body: { pinned?: boolean; locked?: boolean }) => data(await CampusBoardApi.moderate(threadId, body)),
    onSuccess: (thread) => settle(thread, threadId),
  });
}

export function useDeleteThread(place: BoardPlace, threadId: string) {
  const settle = useSettleThread(place);
  return useMutation({
    mutationFn: () => CampusBoardApi.deleteThread(threadId),
    onSuccess: () => settle(null, threadId),
  });
}

/** Replying, editing or removing a reply: the thread's view and the list's reply counts refresh. */
function useReplyChange<V>(place: BoardPlace, threadId: string, fn: (v: V) => Promise<unknown>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => Promise.all([
      client.invalidateQueries({ queryKey: boardKeys.thread(threadId) }),
      client.invalidateQueries({ queryKey: boardKeys.threads(place) }),
    ]),
  });
}

export function useReply(place: BoardPlace, threadId: string) {
  return useReplyChange(place, threadId, async (body: string) => data(await CampusBoardApi.reply(threadId, body)));
}

export function useEditReply(place: BoardPlace, threadId: string) {
  return useReplyChange(place, threadId, async ({ id, body }: { id: string; body: string }) => data(await CampusBoardApi.editReply(id, body)));
}

export function useDeleteReply(place: BoardPlace, threadId: string) {
  return useReplyChange(place, threadId, (replyId: string) => CampusBoardApi.deleteReply(replyId));
}

export function useBoardReport() {
  return useMutation({
    mutationFn: ({ target, id, reason, note }: { target: "threads" | "replies"; id: string; reason: BoardReportReason; note?: string }) =>
      CampusBoardApi.report(target, id, { reason, note: note || undefined }),
  });
}

/** What a failed board call means for the viewer: too many posts, a locked thread, gone, no access, or anything else. */
export function boardProblem(error: unknown): "rate" | "locked" | "gone" | "denied" | "generic" {
  const status = toApiError(error)?.status;
  if (status === 429) return "rate";
  if (status === 423) return "locked";
  if (status === 404) return "gone";
  if (status === 403) return "denied";
  return "generic";
}
