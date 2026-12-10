import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toApiError } from "@/shared/api/errors";
import { CampusClubsApi } from "@/shared/api/endpoints/campus-clubs-api";
import type { ApiResponse } from "@/shared/types";
import type { CampusClub, ClubDraft, ClubProblemCode } from "@/shared/types/campus-club";

const KEY = ["campus", "clubs"] as const;
/** The envelope's data; an empty success is a failed call here. */
function data<T>(res: ApiResponse<T>): T {
  if (res.data === undefined || res.data === null) throw new Error("Empty campus response");
  return res.data;
}

const PROBLEMS: ClubProblemCode[] = ["club-limit", "club-private", "club-name", "club-code", "club-banned"];

/** Every club the caller may see: public ones, their own, and private ones they joined. */
export function useCampusClubs(enabled = true) {
  return useQuery({ queryKey: [...KEY, "all"], queryFn: async () => data(await CampusClubsApi.list()), refetchInterval: 30_000, enabled });
}

/** The caller's own clubs with their plan's limits and today's quiz use. */
export function useMyClubs(enabled = true) {
  return useQuery({ queryKey: [...KEY, "mine"], queryFn: async () => data(await CampusClubsApi.mine()), enabled });
}

export function useCreateClub() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (body: ClubDraft) => data(await CampusClubsApi.create(body)),
    onSuccess: () => client.invalidateQueries({ queryKey: KEY }),
  });
}

export function useUpdateClub(clubId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (body: Partial<ClubDraft>) => data(await CampusClubsApi.update(clubId, body)),
    onSuccess: () => client.invalidateQueries({ queryKey: KEY }),
  });
}

export function useArchiveClub(clubId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => CampusClubsApi.archive(clubId),
    onSuccess: () => client.invalidateQueries({ queryKey: KEY }),
  });
}

/**
 * The invite code of a private club: the owner reads it from `GET /clubs/mine`; `rotate` makes a new one and the
 * old one stops working.
 */
export function useClubCode(clubId: string) {
  const client = useQueryClient();
  const mine = useMyClubs();
  const rotate = useMutation({
    mutationFn: async () => data(await CampusClubsApi.rotateCode(clubId)).code,
    onSuccess: () => client.invalidateQueries({ queryKey: [...KEY, "mine"] }),
  });
  return { code: mine.data?.clubs.find((c) => c.id === clubId)?.inviteCode ?? null, rotate };
}

/** Joins a private club by its invite code; the club comes back with `canEnter`. */
export function useJoinClub() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (code: string) => data(await CampusClubsApi.join(code.trim().toUpperCase())),
    onSuccess: (club: CampusClub) => {
      client.setQueryData<CampusClub[]>([...KEY, "all"], (list) => (list ? [club, ...list.filter((c) => c.id !== club.id)] : list));
      return client.invalidateQueries({ queryKey: [...KEY, "all"] });
    },
  });
}

/** Video lessons of the courses the owner is enrolled in, for a club lecture (403 without `plan.lecture`). */
export function useClubLessons(clubId: string, enabled = true) {
  return useQuery({ queryKey: [...KEY, clubId, "lessons"], queryFn: async () => data(await CampusClubsApi.lessons(clubId)), enabled });
}

/**
 * The club problem behind a failed call: `code` first, then the last segment of `type`, then `title`
 * (the contract names the codes, not the field). `rate` is a 429.
 */
export function clubProblem(error: unknown): ClubProblemCode | "rate" | undefined {
  const api = toApiError(error);
  if (!api) return undefined;
  if (api.status === 429) return "rate";
  const candidates = [api.body.code, api.body.type?.split("/").pop(), api.body.title];
  return PROBLEMS.find((p) => candidates.includes(p));
}
