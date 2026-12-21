import type { UpdateProfileRequest, UserDto } from "@/shared/types";
import { hasAllowedFileType, PROFILE_AVATAR_TYPES } from "@/shared/lib/upload-policy";

export const BIO_MAX = 2000;
export const PHOTO_MAX_BYTES = 1024 * 1024;

type Gender = "MALE" | "FEMALE";

/** What the form edits. The photo is a chosen file that is uploaded on save. */
export interface ProfileDraft {
  name: string;
  bio: string;
  phone: string;
  gender?: Gender;
  photo?: File;
}

export type ProfileErrorKey = "name" | "bio" | "phone" | "photoSize" | "photoType";
export type ProfileErrors = Partial<Record<"name" | "bio" | "phone" | "photo", ProfileErrorKey>>;

export function draftFromUser(user: UserDto): ProfileDraft {
  return { name: user.name ?? "", bio: user.bio ?? "", phone: user.phoneNumber ?? "", gender: user.gender };
}

/** The phone is optional; the server does not check its shape, so the form does (O2). */
const PHONE = /^\+?[0-9 ]{8,15}$/;

/** `photoProblem` comes from picking the file, which is checked before it joins the draft. */
export function validate(draft: ProfileDraft, photoProblem?: "photoSize" | "photoType"): ProfileErrors {
  const errors: ProfileErrors = {};
  if (!draft.name.trim()) errors.name = "name";
  if (draft.bio.length > BIO_MAX) errors.bio = "bio";
  if (draft.phone.trim() && !PHONE.test(draft.phone.trim())) errors.phone = "phone";
  if (photoProblem) errors.photo = photoProblem;
  return errors;
}

export function isDirty(saved: ProfileDraft, draft: ProfileDraft) {
  return (
    draft.name !== saved.name ||
    draft.bio !== saved.bio ||
    draft.phone !== saved.phone ||
    draft.gender !== saved.gender ||
    Boolean(draft.photo)
  );
}

/** The photo problem for a file picked in the form, or undefined when it is fine. */
export function photoProblem(file: File): "photoSize" | "photoType" | undefined {
  if (!hasAllowedFileType(file.type, PROFILE_AVATAR_TYPES)) return "photoType";
  if (file.size > PHOTO_MAX_BYTES) return "photoSize";
  return undefined;
}

/**
 * The server ignores `null` and keeps the old value (UpdateMapper.java:5-7), and only `""` clears a text.
 * So a field is sent only when it changed, and a cleared text is sent as `""`. A saved gender cannot be unset.
 */
export function toRequest(saved: ProfileDraft, draft: ProfileDraft, avatarFileKey?: string): UpdateProfileRequest {
  const request: UpdateProfileRequest = { name: draft.name.trim() };
  if (draft.bio !== saved.bio) request.bio = draft.bio.trim();
  if (draft.phone !== saved.phone) request.phoneNumber = draft.phone.trim();
  if (draft.gender && draft.gender !== saved.gender) request.gender = draft.gender;
  if (avatarFileKey) request.avatarFileKey = avatarFileKey;
  return request;
}
