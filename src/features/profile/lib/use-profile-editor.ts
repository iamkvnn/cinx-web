import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { UserApi } from "@/shared/api/endpoints/user-api";
import { setLanguage, type Language } from "@/shared/i18n";
import { uploadFileWithPresignedUrl } from "@/shared/lib/presigned-upload";
import { hasAllowedFileType, PROFILE_AVATAR_TYPES } from "@/shared/lib/upload-policy";
import type { UserDto } from "@/shared/types";
import { profileKeys } from "../api/queries";
import { draftOf, updateBody, validate, type DraftErrors, type ProfileDraft } from "./profile-data";

const MAX_PHOTO = 1024 * 1024;

export type ProfileEditor = ReturnType<typeof useProfileEditor>;

/** The Hồ sơ cá nhân draft (the same rules as ProfileForm): photo upload, validation, only changes sent. */
export function useProfileEditor(user: UserDto) {
  const { t, i18n } = useTranslation("profile");
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<ProfileDraft>(() => draftOf(user));
  const [errors, setErrors] = useState<DraftErrors>({});
  const [photo, setPhoto] = useState<{ key: string | null; preview: string | null; uploading: boolean; error: string | null }>({ key: null, preview: null, uploading: false, error: null });
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");

  useEffect(() => () => { if (photo.preview) URL.revokeObjectURL(photo.preview); }, [photo.preview]);

  function set<K extends keyof ProfileDraft>(key: K, value: ProfileDraft[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
    setStatus("idle");
  }

  async function pick(file: File | undefined) {
    if (!file) return;
    if (!hasAllowedFileType(file.type, PROFILE_AVATAR_TYPES) || file.size > MAX_PHOTO) {
      setPhoto((p) => ({ ...p, error: t("form.errors.photo") }));
      return;
    }
    const preview = URL.createObjectURL(file);
    setPhoto({ key: null, preview, uploading: true, error: null });
    try {
      const key = await uploadFileWithPresignedUrl(file, { serviceType: "user" });
      setPhoto({ key, preview, uploading: false, error: null });
    } catch {
      setPhoto({ key: null, preview: null, uploading: false, error: t("form.errors.upload") });
    }
  }

  function reset() {
    setDraft(draftOf(user));
    setErrors({});
    setPhoto({ key: null, preview: null, uploading: false, error: null });
    setStatus("idle");
  }

  async function save() {
    const found = validate(draft);
    setErrors(found);
    const [invalid] = Object.keys(found);
    if (invalid) {
      const field = document.getElementById(`profile-${invalid}`);
      field?.scrollIntoView({ block: "center" });
      field?.focus({ preventScroll: true });
    }
    if (invalid || !user.userId) return;
    setStatus("saving");
    try {
      const saved = (await UserApi.updateUser(user.userId, updateBody(user, draft, photo.key))).data;
      if (saved) queryClient.setQueryData(profileKeys.me, saved);
      else await queryClient.invalidateQueries({ queryKey: profileKeys.me });
      setPhoto({ key: null, preview: null, uploading: false, error: null });
      setStatus("saved");
    } catch {
      setStatus("error");
    }
  }

  const stored = draftOf(user);
  const changed = (Object.keys(stored) as (keyof ProfileDraft)[]).filter((key) => draft[key] !== stored[key]).length + (photo.preview || photo.key ? 1 : 0);
  const language = (i18n.language === "en" ? "en" : "vi") as Language;

  return { draft, set, errors, photo, pick, reset, save, status, changed, dirty: changed > 0, language, setLanguage };
}
