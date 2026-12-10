export * from "./auth";
export * from "./cart";
export * from "./course";
export * from "./enrollment";
export * from "./learning";
export * from "./notification";
export * from "./commerce";
export * from "./social";
export * from "./user";
export * from "./file";
export * from "./shared";
export * from "./custom";
export * from "./recommendation";
export * from "./featured";
export * from "./study-plan";
export * from "./instructor";
export * from "./instructor-courses";
export * from "./instructor-public";
export * from "./editor";
export * from "./plans";
export * from "./assistant";

// Resolve conflicts by explicitly re-exporting the authoritative versions
export type { CourseResponse, CategoryResponse, CourseImageResponse, InstructorResponse } from "./course";
export type { PresignedUrlResponse } from "./file";
export type { PaginatedMetadata } from "./shared";
export type { StatisticsByTimeResponse } from "./course";export * from "./campus";
