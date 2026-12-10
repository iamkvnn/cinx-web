import { type Ref } from "react";
import { Camera, Mail } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { UserDto } from "@/shared/types";
import { Avatar } from "@/shared/ui/Avatar";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Input, Radio, Select, SelectItem, Textarea } from "@/shared/ui/Field";
import { SectionHead, SaveBar, SettingRow, SettingsGroup } from "./SettingsParts";
import { photoOf } from "../lib/frame-data";
import type { ProfileEditor } from "../lib/use-profile-editor";

/** Hồ sơ cá nhân as settings rows; the card in the left column shows the draft while it is edited. */
export function ProfileForm({ editor, me, onPickPhoto, headingRef }: { editor: ProfileEditor; me: UserDto; onPickPhoto: () => void; headingRef?: Ref<HTMLHeadingElement> }) {
  const { t } = useTranslation("profile");
  const { draft, set, errors, photo } = editor;
  const error = (text: string) => <span className="font-semibold text-bad-strong">{text}</span>;
  return (
    <>
      <SectionHead title={t("form.title")} meta={t("form.sub")} headingRef={headingRef} />
      <SettingsGroup title={t("v2.groups.photoName")}>
        <SettingRow label={t("form.photo")} help={photo.error ? error(photo.error) : photo.uploading ? t("form.uploading") : t("form.photoHint")}>
          <span className="flex items-center gap-3">
            <Avatar name={draft.name || "cinx"} src={photoOf(me, photo.preview)} size="md" />
            <Button variant="secondary" loading={photo.uploading} onClick={onPickPhoto}><Camera aria-hidden />{t("form.changePhoto")}</Button>
          </span>
        </SettingRow>
        <SettingRow label={t("form.name")} htmlFor="profile-name" help={errors.name ? error(t("form.errors.name")) : undefined}>
          <Input id="profile-name" value={draft.name} aria-invalid={errors.name || undefined} onChange={(e) => set("name", e.target.value)} className="sm:w-80" autoComplete="name" />
        </SettingRow>
      </SettingsGroup>

      <SettingsGroup title={t("v2.groups.contact")}>
        <SettingRow label={t("form.email")} help={t("form.emailHint")}>
          <span className="flex min-w-0 items-center gap-2 text-base font-semibold text-fg">
            <Mail aria-hidden className="size-4 shrink-0 text-fg-subtle" /><span className="truncate">{me.email}</span>
            <Badge size="sm">{t("form.readOnly")}</Badge>
          </span>
        </SettingRow>
        <SettingRow label={t("form.phone")} htmlFor="profile-phone" help={errors.phone ? error(t("form.errors.phone")) : undefined}>
          <Input id="profile-phone" inputMode="tel" autoComplete="tel" value={draft.phone} placeholder={t("form.phonePlaceholder")} aria-invalid={errors.phone || undefined} onChange={(e) => set("phone", e.target.value)} className="sm:w-80" />
        </SettingRow>
      </SettingsGroup>

      <SettingsGroup title={t("v2.groups.about")}>
        <SettingRow label={t("form.gender")}>
          <div role="radiogroup" aria-label={t("form.gender")} className="flex gap-6">
            <Radio name="profile-gender" label={t("form.male")} checked={draft.gender === "MALE"} onChange={() => set("gender", "MALE")} />
            <Radio name="profile-gender" label={t("form.female")} checked={draft.gender === "FEMALE"} onChange={() => set("gender", "FEMALE")} />
          </div>
        </SettingRow>
        <SettingRow label={t("form.bio")} htmlFor="profile-bio" stack help={errors.bio ? error(t("form.errors.bio")) : t("form.bioCount", { n: draft.bio.length })}>
          <Textarea id="profile-bio" rows={4} value={draft.bio} placeholder={t("form.bioPlaceholder")} aria-invalid={errors.bio || undefined} onChange={(e) => set("bio", e.target.value)} />
        </SettingRow>
      </SettingsGroup>

      <SettingsGroup title={t("v2.groups.device")}>
        <SettingRow label={t("form.language")} help={t("form.languageHint")}>
          <Select value={editor.language} onValueChange={(v) => editor.setLanguage(v as "vi" | "en")} aria-label={t("form.language")} className="sm:w-48">
            <SelectItem value="vi">{t("form.vi")}</SelectItem>
            <SelectItem value="en">{t("form.en")}</SelectItem>
          </Select>
        </SettingRow>
      </SettingsGroup>
      <SaveBar editor={editor} />
    </>
  );
}
