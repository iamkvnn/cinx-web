import { useRef, useState, type ReactNode } from "react";
import { BadgeCheck, Camera, CircleAlert, ExternalLink, FileText, Globe, Lock, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { btn } from "@/features/instructor/ui/classes";
import { UserApi } from "@/shared/api/endpoints/user-api";
import { formatNumber } from "@/shared/i18n";
import { openSignedLink } from "@/shared/lib/open-signed-link";
import { acceptFileTypes, PROFILE_AVATAR_TYPES } from "@/shared/lib/upload-policy";
import { cn } from "@/shared/lib/utils";
import { useToastStore } from "@/shared/stores/toast-store";
import type { UserDto } from "@/shared/types";
import { Portrait } from "@/shared/ui/learn/Portrait";
import { BIO_MAX, type ProfileDraft, type ProfileErrors } from "./profile-model";

const card = "rounded-[18px] bg-surface p-6 shadow-[0_1px_2px_rgba(20,19,43,.05),0_0_0_1px_var(--color-line)] scroll-mt-6";
const input = "h-11 w-full rounded-xl border-0 bg-soft px-3.5 text-[15px] font-semibold text-fg placeholder:font-medium placeholder:text-fg-subtle focus:bg-surface focus:shadow-[inset_0_0_0_1.5px_var(--color-brand)] focus:outline-none read-only:text-fg-muted aria-invalid:bg-bad-subtle aria-invalid:shadow-[inset_0_0_0_1.5px_var(--color-bad)] disabled:opacity-60";
const labelClass = "text-[13.5px] font-bold text-fg";
const hint = "text-[13px] leading-normal text-fg-subtle";

interface SectionProps {
  id: string;
  title: string;
  text?: string;
  tag?: "public" | "private";
  children: ReactNode;
}

export function Section({ id, title, text, tag, children }: SectionProps) {
  const { t } = useTranslation("studio");
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={card}>
      <div className="mb-5 flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 id={`${id}-title`} className="m-0 text-[17px] font-extrabold text-fg">{title}</h2>
          {text ? <p className="m-0 mt-1 text-[13.5px] leading-normal text-fg-muted">{text}</p> : null}
        </div>
        {tag ? (
          <span className={cn("inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-bold", tag === "public" ? "bg-brand-subtle text-brand" : "bg-soft text-fg-muted")}>
            {tag === "public" ? <Globe aria-hidden className="size-3.5" /> : <Lock aria-hidden className="size-3.5" />}
            {t(`profile.tag.${tag}`)}
          </span>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function FieldError({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="m-0 flex items-center gap-1.5 text-[13px] font-semibold text-bad">
      <CircleAlert aria-hidden className="size-[15px] shrink-0" />{children}
    </p>
  );
}

/** `yyyy-MM-ddTHH:mm:ss` to `MM/yyyy`. */
function monthYear(date?: string) {
  return date && /^\d{4}-\d{2}/.test(date) ? `${date.slice(5, 7)}/${date.slice(0, 4)}` : "";
}

interface FormProps {
  draft: ProfileDraft;
  saved: ProfileDraft;
  errors: ProfileErrors;
  disabled: boolean;
  onChange: (patch: Partial<ProfileDraft>) => void;
}

interface PublicProps extends FormProps {
  avatarUrl?: string;
  photoPreview?: string;
  onPickPhoto: (file: File) => void;
}

export function PublicSection({ draft, errors, disabled, avatarUrl, photoPreview, onChange, onPickPhoto }: PublicProps) {
  const { t } = useTranslation("studio");
  const fileRef = useRef<HTMLInputElement>(null);
  const over = draft.bio.length - BIO_MAX;
  return (
    <Section id="profile-public" title={t("profile.public.title")} text={t("profile.public.text")} tag="public">
      <div className="grid gap-2">
        <span className={labelClass}>{t("profile.public.photo")}</span>
        <div className="flex items-center gap-5">
          <Portrait src={photoPreview ?? avatarUrl} name={draft.name || "?"} size={96} />
          <div className="grid justify-items-start gap-2">
            <button type="button" disabled={disabled} onClick={() => fileRef.current?.click()} className={btn("ghost", "md", "h-10 text-sm")}>
              <Camera aria-hidden />{t("profile.public.changePhoto")}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept={acceptFileTypes(PROFILE_AVATAR_TYPES)}
              aria-label={t("profile.public.changePhoto")}
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) onPickPhoto(file);
              }}
            />
            <span className={hint}>{t("profile.public.photoHint")}</span>
            {errors.photo ? <FieldError id="photo-error">{t(`profile.error.${errors.photo}`)}</FieldError> : null}
          </div>
        </div>
      </div>
      <div className="mt-5 grid gap-2">
        <label htmlFor="profile-name" className={labelClass}>{t("profile.public.name")}</label>
        <input
          id="profile-name"
          className={input}
          value={draft.name}
          disabled={disabled}
          autoComplete="name"
          placeholder={t("profile.public.namePlaceholder")}
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? "name-error" : undefined}
          onChange={(event) => onChange({ name: event.target.value })}
        />
        {errors.name ? <FieldError id="name-error">{t("profile.error.name")}</FieldError> : null}
      </div>
      <div className="mt-5 grid gap-2">
        <div className="flex items-baseline">
          <label htmlFor="profile-bio" className={labelClass}>{t("profile.public.bio")}</label>
          <span className={cn("ml-auto text-[12.5px] font-semibold tabular-nums", over > 0 ? "text-bad" : "text-fg-subtle")}>
            {formatNumber(draft.bio.length)} / {formatNumber(BIO_MAX)}
          </span>
        </div>
        <textarea
          id="profile-bio"
          className={cn(input, "h-auto min-h-[168px] resize-y px-3.5 py-3 font-medium leading-relaxed")}
          value={draft.bio}
          disabled={disabled}
          placeholder={t("profile.public.bioPlaceholder")}
          aria-invalid={Boolean(errors.bio)}
          aria-describedby={errors.bio ? "bio-error" : "bio-hint"}
          onChange={(event) => onChange({ bio: event.target.value })}
        />
        <span id="bio-hint" className={hint}>{t("profile.public.bioHint")}</span>
        {errors.bio ? <FieldError id="bio-error">{t("profile.error.bio", { n: formatNumber(Math.max(over, 0)) })}</FieldError> : null}
      </div>
    </Section>
  );
}

export function PrivateSection({ draft, saved, errors, disabled, email, onChange }: FormProps & { email?: string }) {
  const { t } = useTranslation("studio");
  const genders = [{ value: "MALE" as const, label: t("profile.private.male") }, { value: "FEMALE" as const, label: t("profile.private.female") }];
  return (
    <Section id="profile-private" title={t("profile.private.title")} text={t("profile.private.text")} tag="private">
      <div className="grid grid-cols-2 gap-5 max-sm:grid-cols-1">
        <div className="grid content-start gap-2">
          <label htmlFor="profile-email" className={labelClass}>{t("profile.private.email")}</label>
          <input id="profile-email" className={input} value={email ?? ""} readOnly aria-describedby="email-hint" />
          <span id="email-hint" className={hint}>{t("profile.private.emailHint")}</span>
        </div>
        <div className="grid content-start gap-2">
          <label htmlFor="profile-phone" className={labelClass}>
            {t("profile.private.phone")}<small className="ml-1.5 font-semibold text-fg-subtle">{t("profile.private.optional")}</small>
          </label>
          <input
            id="profile-phone"
            className={input}
            value={draft.phone}
            disabled={disabled}
            inputMode="tel"
            autoComplete="tel"
            placeholder="09xx xxx xxx"
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? "phone-error" : undefined}
            onChange={(event) => onChange({ phone: event.target.value })}
          />
          {errors.phone ? <FieldError id="phone-error">{t("profile.error.phone")}</FieldError> : null}
        </div>
      </div>
      <div className="mt-5 grid gap-2">
        <span id="gender-label" className={labelClass}>{t("profile.private.gender")}<small className="ml-1.5 font-semibold text-fg-subtle">{t("profile.private.optional")}</small></span>
        <div role="group" aria-labelledby="gender-label" className="inline-flex w-fit gap-0.5 rounded-xl bg-soft p-[3px]">
          {genders.map((g) => {
            const pressed = draft.gender === g.value;
            return (
              <button
                key={g.value}
                type="button"
                aria-pressed={pressed}
                disabled={disabled}
                // a saved gender cannot be unset: the server ignores null, so the choice only moves to the other one
                onClick={() => onChange({ gender: pressed && !saved.gender ? undefined : g.value })}
                className={cn("h-[38px] rounded-[9px] px-5 text-sm font-bold", pressed ? "bg-surface text-fg shadow-[0_1px_2px_rgba(20,19,43,.12)]" : "text-fg-muted hover:text-fg")}
              >
                {g.label}
              </button>
            );
          })}
        </div>
      </div>
    </Section>
  );
}

function Row({ icon, ok, title, text, action }: { icon: ReactNode; ok?: boolean; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="flex items-center gap-3.5 py-1 [&+&]:mt-3.5 [&+&]:border-t [&+&]:border-line [&+&]:pt-[18px]">
      <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl [&_svg]:size-[19px]", ok ? "bg-ok-subtle text-ok" : "bg-soft text-fg-muted")}>{icon}</span>
      <div className="min-w-0 flex-1">
        <b className="block text-[14.5px] font-bold text-fg">{title}</b>
        <span className="mt-0.5 block text-[13px] leading-snug text-fg-muted">{text}</span>
      </div>
      {action}
    </div>
  );
}

/** The CV is private: a 10-minute link is fetched on click and opened in a new tab. */
function ViewCv() {
  const { t } = useTranslation("studio");
  const [opening, setOpening] = useState(false);
  async function open() {
    setOpening(true);
    const opened = await openSignedLink(async () => (await UserApi.ownCvLink()).data?.url);
    setOpening(false);
    if (!opened) useToastStore.getState().addToast(t("profile.partner.cvFailed"), "error");
  }
  return (
    <button type="button" aria-busy={opening || undefined} disabled={opening} onClick={() => void open()} className={btn("ghost", "md", "h-10 text-sm")}>
      {t("profile.partner.viewCv")}<ExternalLink aria-hidden />
    </button>
  );
}

export function PartnerSection({ user }: { user: UserDto }) {
  const { t } = useTranslation("studio");
  const verified = Boolean(user.isInstructorVerified) && !user.isPartnershipTerminated;
  return (
    <Section id="profile-partner" title={t("profile.partner.title")} text={t("profile.partner.text")} tag="private">
      <Row
        icon={<FileText aria-hidden />}
        title={t("profile.partner.cv")}
        text={t("profile.partner.cvText")}
        action={user.hasCv ? <ViewCv /> : null}
      />
      {verified ? (
        <Row ok icon={<BadgeCheck aria-hidden />} title={t("profile.partner.verified")} text={t("profile.partner.verifiedText", { date: monthYear(user.instructorVerifiedAt) })} />
      ) : null}
    </Section>
  );
}

export function SecuritySection() {
  const { t } = useTranslation("studio");
  const navigate = useNavigate();
  return (
    <Section id="profile-security" title={t("profile.security.title")}>
      <Row
        icon={<ShieldCheck aria-hidden />}
        title={t("profile.security.password")}
        text={t("profile.security.passwordText")}
        action={<button type="button" onClick={() => void navigate("/user-profile?tab=security")} className={btn("ghost", "md", "h-10 text-sm")}>{t("profile.security.change")}<ExternalLink aria-hidden /></button>}
      />
    </Section>
  );
}
