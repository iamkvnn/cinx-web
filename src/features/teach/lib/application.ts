import type { UserDto } from "@/shared/types";

export type ApplicationStage = "form" | "pending" | "rejected" | "approved" | "terminated";

export const CV_MAX_BYTES = 5 * 1024 * 1024;
export const BIO_MIN = 50;
export const BIO_MAX = 1000;

export function stageOf(profile: UserDto): ApplicationStage {
  if (profile.isPartnershipTerminated) return "terminated";
  if (profile.instructorApplicationStatus === "PENDING") return "pending";
  if (profile.instructorApplicationStatus === "REJECTED") return "rejected";
  if (profile.instructorApplicationStatus === "APPROVED") return "approved";
  return "form";
}

export type Draft = { cv: File | null; bio: string };
