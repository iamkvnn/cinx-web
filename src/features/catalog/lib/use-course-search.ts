import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CourseApi } from "@/shared/api/endpoints/course-api";
import type { CourseResponse } from "@/shared/types";

const DEBOUNCE_MS = 250;

/** A few matching courses for the text typed so far (the keyword list, after a short pause); empty until two characters. */
export function useCourseSearch(query: string, size = 6): { courses: CourseResponse[]; loading: boolean } {
  const [settled, setSettled] = useState("");
  useEffect(() => {
    const id = window.setTimeout(() => setSettled(query.trim()), DEBOUNCE_MS);
    return () => window.clearTimeout(id);
  }, [query]);
  const enabled = settled.length >= 2;
  const result = useQuery({
    queryKey: ["courses", "quick-search", settled, size],
    queryFn: async ({ signal }) => (await CourseApi.getAllCourses({ query: settled, size }, { signal })).data ?? [],
    enabled,
    staleTime: 60_000,
    retry: false,
  });
  return { courses: enabled ? (result.data ?? []) : [], loading: enabled && (result.isFetching || settled !== query.trim()) };
}
