import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CampusApi } from "@/shared/api/endpoints/campus-api";
import type { CampusEvent, ScheduleCampusEvent } from "@/shared/types";

const KEY = ["campus"] as const;

export function useCampusLobby() {
  const presence = useQuery({ queryKey: [...KEY, "presence"], queryFn: async () => (await CampusApi.presence()).data, refetchInterval: 15_000 });
  const zones = useQuery({ queryKey: [...KEY, "zones"], queryFn: async () => (await CampusApi.zones()).data, refetchInterval: 30_000 });
  const events = useQuery({ queryKey: [...KEY, "events"], queryFn: async () => (await CampusApi.events()).data, refetchInterval: 60_000 });
  return { presence, zones, events };
}

/** The season in force and the caller's seasonal unlocks; a failed read means no season, never an error on screen. */
export function useCampusSeason() {
  return useQuery({ queryKey: [...KEY, "season"], queryFn: async () => (await CampusApi.season()).data, staleTime: 60_000, retry: 1 });
}

export function useMyCampusZone() {
  return useQuery({ queryKey: [...KEY, "mine"], queryFn: async () => (await CampusApi.myZone()).data });
}

/** Video lessons of the courses the host teaches, for the lecture hall. */
export function useMyZoneLessons(enabled = true) {
  return useQuery({ queryKey: [...KEY, "mine", "lessons"], queryFn: async () => (await CampusApi.myLessons()).data, enabled, staleTime: 5 * 60_000 });
}

export function useSaveMyZone() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: CampusApi.saveMyZone,
    onSuccess: () => client.invalidateQueries({ queryKey: KEY }),
  });
}

export function useScheduleEvent() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: ScheduleCampusEvent) => CampusApi.schedule(body),
    onSuccess: () => client.invalidateQueries({ queryKey: KEY }),
  });
}

export function useUpdateEvent() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string } & Omit<ScheduleCampusEvent, "courseId">) => CampusApi.updateEvent(id, body),
    onSuccess: () => client.invalidateQueries({ queryKey: KEY }),
  });
}

export function useCancelEvent() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => CampusApi.cancel(id),
    onSuccess: () => client.invalidateQueries({ queryKey: KEY }),
  });
}

/**
 * Rings or silences the caller's bell on an event: the list shows it at once, and a failed call puts that one event
 * back and reaches `onError` (a 409 means the event starts soon).
 */
export function useEventReminder(onError: (error: unknown, on: boolean) => void) {
  const client = useQueryClient();
  const key = [...KEY, "events"];
  const mark = (id: string, on: boolean) => client.setQueryData<CampusEvent[]>(key, (list) => list?.map((e) => (e.id === id ? { ...e, reminded: on } : e)));
  return useMutation({
    mutationFn: ({ id, on }: { id: string; on: boolean }) => (on ? CampusApi.remind(id) : CampusApi.unremind(id)),
    onMutate: async ({ id, on }) => {
      await client.cancelQueries({ queryKey: key });
      mark(id, on);
    },
    onError: (error, { id, on }) => {
      mark(id, !on);
      onError(error, on);
    },
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  });
}
