/** Keep these content types aligned with the corresponding presigned upload endpoints in cinx-backend. */
export const COURSE_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"] as const;

/** Direct HTML video playback is supported for MP4, WebM and MOV uploads. */
export const COURSE_VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"] as const;

export const COURSE_ASSIGNMENT_ATTACHMENT_TYPES = [
  ...COURSE_IMAGE_TYPES,
  ...COURSE_VIDEO_TYPES,
  "application/pdf",
  "application/zip",
  "text/plain",
  "text/csv",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
] as const;

export const LEARNER_ASSIGNMENT_ATTACHMENT_TYPES = ["application/pdf", ...COURSE_IMAGE_TYPES] as const;
export const PROFILE_AVATAR_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
export const ASSISTANT_MATERIAL_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
] as const;

export const acceptFileTypes = (types: readonly string[]) => types.join(",");
export const hasAllowedFileType = (fileType: string, types: readonly string[]) => types.includes(fileType);
