import type { CourseListingItem } from "@/data/courses";
import type { PaginatedMetadata } from "@/shared/types";

export type CourseCategoryFilter = {
  id: string;
  label: string;
  count?: string;
  isMock?: boolean;
};

export type CourseCatalogResult = {
  courses: CourseListingItem[];
  meta: PaginatedMetadata;
};
