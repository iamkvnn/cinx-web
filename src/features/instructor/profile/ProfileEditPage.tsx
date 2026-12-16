import { useEffect, useMemo, useState } from "react";
import { Link, useBlocker } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ExternalLink, RefreshCw, WifiOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { instructorKeys } from "@/features/instructors/api/queries";
import { profileKeys, useCurrentUser } from "@/features/profile/api/queries";
import { ConfirmDialog } from "@/features/instructor/ui/ConfirmDialog";
import { StudioDialog } from "@/features/instructor/ui/StudioDialog";
import { btn } from "@/features/instructor/ui/classes";
import { UserApi } from "@/shared/api/endpoints/user-api";
import { toApiError } from "@/shared/api/errors";
import { usePageTitle } from "@/shared/components/PageTitle";
import { uploadFileWithPresignedUrl } from "@/shared/lib/presigned-upload";
import { useToastStore } from "@/shared/stores/toast-store";
import type { UserDto } from "@/shared/types";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { PartnerSection, PrivateSection, PublicSection, SecuritySection } from "./ProfileSections";
import { BrandKitSection } from "./brand-kit/BrandKitSection";
import { ProfileRail } from "./ProfileRail";
import { SaveBar, type SaveBarState } from "./SaveBar";
import { draftFromUser, isDirty, photoProblem, toRequest, validate, type ProfileDraft, type ProfileErrors } from "./profile-model";

const frame = "mx-auto max-w-[1600px] px-8 pb-2 max-sm:px-4";

/** /instructor/profile: the instructor's own profile in four groups, saved with one explicit press (ui-spec.md, layout JB). */
export function ProfileEditPage() {
  const { t } = useTranslation(["studio", "common"]);
  const user = useCurrentUser();
  usePageTitle(t("studio:profile.title"));

  if (user.isPending) return <PageSkeleton />;
  if (user.isError || !user.data?.userId) {
    return (
      <div className={frame}>
        <StateCard
          className="mx-auto my-[90px] max-w-[560px]"
          tone="error"
          icon={<WifiOff aria-hidden />}
          title={t("studio:profile.loadFailed.title")}
          text={t("studio:profile.loadFailed.text")}
          actions={
            <button type="button" disabled={user.isFetching} onClick={() => user.refetch()} className={btn("primary", "md", "h-12 px-5 text-[15px]")}>
              <RefreshCw aria-hidden />{t("common:state.retry")}
            </button>
          }
        />
      </div>
    );
  }
  return <ProfileForm user={user.data} />;
}

function PageSkeleton() {
  return (
    <div className={frame} aria-busy>
      <div className="my-7 grid gap-2.5"><Skeleton className="h-7 w-60" /><Skeleton className="h-3.5 w-[420px] max-w-full" /></div>
      <div className="grid grid-cols-[220px_minmax(0,780px)] justify-center gap-12 max-lg:grid-cols-1">
        <div className="grid content-start gap-2.5 max-lg:hidden">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[38px] rounded-[10px]" />)}</div>
        <div className="grid gap-[18px]">
          {[0, 1, 2].map((i) => (
            <div key={i} className="grid gap-4 rounded-[18px] bg-surface p-6 shadow-[0_0_0_1px_var(--color-line)]">
              <Skeleton className="h-5 w-52" /><Skeleton className="h-11 rounded-xl" /><Skeleton className="h-11 rounded-xl" /><Skeleton className="h-[110px] rounded-xl" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** The server fields a 400 can name, mapped to the inline error of the form. */
const SERVER_FIELD: Record<string, "name" | "bio" | "phone"> = { name: "name", bio: "bio", phoneNumber: "phone" };

function ProfileForm({ user }: { user: UserDto }) {
  const { t } = useTranslation("studio");
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const saved = useMemo(() => draftFromUser(user), [user]);
  const [draft, setDraft] = useState<ProfileDraft>(saved);
  const [photoError, setPhotoError] = useState<"photoSize" | "photoType">();
  const [serverErrors, setServerErrors] = useState<ProfileErrors>({});
  const [saving, setSaving] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const photoPreview = useMemo(() => (draft.photo ? URL.createObjectURL(draft.photo) : undefined), [draft.photo]);
  useEffect(() => () => { if (photoPreview) URL.revokeObjectURL(photoPreview); }, [photoPreview]);

  const errors: ProfileErrors = { ...validate(draft, photoError), ...serverErrors };
  // a refused photo never joins the draft, so it must not lock saving the other fields
  const errorCount = Object.keys(errors).filter((key) => key !== "photo").length;
  const dirty = isDirty(saved, draft);
  const fresh = !dirty && (!saved.name.trim() || !saved.bio.trim());
  const barState: SaveBarState = saving ? "saving" : errorCount > 0 ? "invalid" : dirty ? "dirty" : fresh ? "fresh" : "clean";

  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && !saving && currentLocation.pathname !== nextLocation.pathname);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const change = (patch: Partial<ProfileDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setServerErrors({});
  };

  const pickPhoto = (file: File) => {
    const problem = photoProblem(file);
    setPhotoError(problem);
    if (!problem) change({ photo: file });
  };

  const discard = () => {
    setDraft(saved);
    setPhotoError(undefined);
    setServerErrors({});
  };

  /** Resolves true when the profile was saved. */
  async function save(): Promise<boolean> {
    if (saving || errorCount > 0 || !dirty || !user.userId) return false;
    setSaving(true);
    try {
      let avatarFileKey: string | undefined;
      if (draft.photo) {
        try {
          avatarFileKey = await uploadFileWithPresignedUrl(draft.photo, { fallbackContentType: "image/jpeg" });
        } catch {
          addToast(t("profile.photoFailed"), "error");
          return false;
        }
      }
      const response = await UserApi.updateUser(user.userId, toRequest(saved, draft, avatarFileKey));
      const next = response.data;
      if (next) {
        queryClient.setQueryData(profileKeys.me, next);
        setDraft(draftFromUser(next));
      }
      setPhotoError(undefined);
      void queryClient.invalidateQueries({ queryKey: instructorKeys.profile(user.userId) });
      addToast(t("profile.saved"), "success");
      return true;
    } catch (error) {
      const api = toApiError(error);
      const fields = (api?.body.errors ?? []).map((e) => SERVER_FIELD[e.field]).filter(Boolean);
      if (api?.status === 400 && fields.length > 0) {
        setServerErrors(Object.fromEntries(fields.map((key) => [key, key])) as ProfileErrors);
      } else {
        addToast(api?.status === 403 ? t("profile.saveForbidden") : t("profile.saveFailed"), "error");
      }
      return false;
    } finally {
      setSaving(false);
    }
  }

  const shared = { draft, saved, errors, disabled: saving, onChange: change };

  return (
    <div className={frame}>
      <div className="my-7 flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="m-0 text-2xl font-extrabold tracking-[-0.02em] text-fg">{t("profile.title")}</h1>
          <p className="m-0 mt-1.5 text-sm leading-normal text-fg-muted">{t("profile.subtitle")}</p>
        </div>
        <Link to={`/instructors/${user.userId}`} target="_blank" rel="noreferrer" className={btn("ghost", "md", "h-10 text-sm")}>
          {t("profile.viewPublic")}<ExternalLink aria-hidden />
        </Link>
      </div>
      <div className="grid grid-cols-[220px_minmax(0,780px)] justify-center gap-12 max-lg:grid-cols-1">
        <ProfileRail />
        {/* a field reached by Tab scrolls clear of the sticky SaveBar (~96px) and the sticky studio header (98px) */}
        <div className="grid min-w-0 content-start gap-[18px] [&>section_:is(input,textarea,select,button,a)]:scroll-mb-40 [&>section_:is(input,textarea,select,button,a)]:scroll-mt-28">
          <PublicSection {...shared} avatarUrl={user.avatarUrl} photoPreview={photoPreview} onPickPhoto={pickPhoto} />
          <PrivateSection {...shared} email={user.email} />
          <BrandKitSection />
          <PartnerSection user={user} />
          <SecuritySection />
          <SaveBar state={barState} errorCount={errorCount} onSave={() => void save()} onDiscard={() => setConfirmDiscard(true)} />
        </div>
      </div>

      {confirmDiscard ? (
        <ConfirmDialog
          title={t("profile.cancel.title")}
          confirmLabel={t("profile.cancel.confirm")}
          tone="badSolid"
          onConfirm={async () => discard()}
          onClose={() => setConfirmDiscard(false)}
        >
          {t("profile.cancel.text")}
        </ConfirmDialog>
      ) : null}

      {blocker.state === "blocked" ? (
        <StudioDialog
          title={t("profile.leave.title")}
          closeLabel={t("common.close")}
          onClose={() => blocker.reset()}
          className="w-[480px]"
          footer={
            <>
              <button type="button" onClick={() => blocker.proceed()} className={btn("bad")}>{t("profile.leave.leave")}</button>
              <button type="button" onClick={() => void save().finally(() => blocker.reset())} className={btn("primary")}>{t("profile.leave.stay")}</button>
            </>
          }
        >
          <p className="m-0 px-5 py-4 text-[13.5px] font-medium leading-relaxed text-fg-muted">{t("profile.leave.text")}</p>
        </StudioDialog>
      ) : null}
    </div>
  );
}
