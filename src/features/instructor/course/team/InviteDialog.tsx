import { useId, useRef, useState } from "react";
import { CircleCheck, LoaderCircle, Send } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toApiError } from "@/shared/api/errors";
import { CourseCollaboratorApi } from "@/shared/api/endpoints/instructor-courses-api";
import type { CourseRole, InstructorLookup } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { useToastStore } from "@/shared/stores/toast-store";
import { btn, field } from "../../ui/classes";
import { Avatar } from "../../ui/StudioBits";
import { StudioDialog } from "../../ui/StudioDialog";

type InvitableRole = Exclude<CourseRole, "OWNER">;

interface InviteDialogProps {
  courseId: string;
  onClose: () => void;
  /** after the invitation is saved */
  onInvited: () => Promise<unknown>;
}

// the server refuses anything else, so it is told apart here from "no such instructor"
const EMAIL = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;

type Lookup = { state: "idle" } | { state: "looking"; email: string } | { state: "found"; email: string; who: InstructorLookup } | { state: "missing"; email: string } | { state: "invalid"; email: string };

const REJECTED = new Set<Lookup["state"]>(["missing", "invalid"]);

function LookupResult({ lookup }: { lookup: Lookup }) {
  const { t } = useTranslation("studio");
  if (lookup.state === "missing") return <span className="text-bad">{t("course.invite.notFound")}</span>;
  if (lookup.state === "invalid") return <span className="text-bad">{t("course.invite.invalidEmail")}</span>;
  if (lookup.state !== "found") return null;
  return (
    <span className="flex items-center gap-1.5 text-ok-strong [&_svg]:size-3.5">
      <Avatar src={lookup.who.avatarUrl} name={lookup.who.name} size={18} />
      {t("course.invite.found", { name: lookup.who.name })}
      <CircleCheck aria-hidden />
    </span>
  );
}

/**
 * "Mời người cùng dạy" (kz-course ?teaminv): an exact email, looked up on blur or Enter (no directory), then the role.
 * Sending waits for a found instructor; 409 says they are already on the team or invited.
 */
export function InviteDialog({ courseId, onClose, onInvited }: InviteDialogProps) {
  const { t } = useTranslation("studio");
  const addToast = useToastStore((s) => s.addToast);
  const emailId = useId();
  const hintId = useId();
  const [email, setEmail] = useState("");
  const [lookup, setLookup] = useState<Lookup>({ state: "idle" });
  const [role, setRole] = useState<InvitableRole>("MANAGER");
  const [sending, setSending] = useState(false);
  const [conflict, setConflict] = useState(false);
  const latest = useRef("");

  async function look() {
    const value = email.trim().toLowerCase();
    if (!value || (lookup.state !== "idle" && lookup.email === value)) return;
    latest.current = value;
    setConflict(false);
    if (!EMAIL.test(value)) {
      setLookup({ state: "invalid", email: value });
      return;
    }
    setLookup({ state: "looking", email: value });
    try {
      const who = (await CourseCollaboratorApi.lookup(courseId, value)).data;
      if (latest.current !== value) return;
      setLookup(who ? { state: "found", email: value, who } : { state: "missing", email: value });
    } catch (error) {
      if (latest.current !== value) return;
      const e = toApiError(error);
      if (e?.status === 404) setLookup({ state: "missing", email: value });
      else {
        setLookup({ state: "idle" });
        addToast(e?.status === 403 ? t("courses.actions.forbidden") : t("courses.actions.failed"), "error");
      }
    }
  }

  async function send() {
    if (lookup.state !== "found" || sending) return;
    setSending(true);
    setConflict(false);
    try {
      await CourseCollaboratorApi.invite(courseId, { instructorId: lookup.who.instructorId, role });
      addToast(t("course.invite.sent"), "success");
      await onInvited();
      onClose();
    } catch (error) {
      const e = toApiError(error);
      if (e?.status === 409) setConflict(true);
      else addToast(e?.status === 403 ? t("courses.actions.forbidden") : t("courses.actions.failed"), "error");
      setSending(false);
    }
  }

  const current = lookup.state !== "idle" && lookup.email === email.trim().toLowerCase();
  const ready = current && lookup.state === "found";

  return (
    <StudioDialog
      title={t("course.invite.title")}
      closeLabel={t("common.close")}
      onClose={() => (sending ? undefined : onClose())}
      className="w-[540px]"
      footer={
        <>
          <button type="button" onClick={onClose} disabled={sending} className={btn("ghost")}>{t("common.cancel")}</button>
          <button type="button" onClick={() => void send()} disabled={!ready || sending} aria-busy={sending} className={btn("primary")}>
            {sending ? <LoaderCircle aria-hidden className="animate-spin" /> : <Send aria-hidden />}
            {t("course.invite.send")}
          </button>
        </>
      }
    >
      <div className="grid gap-4 px-5 py-4 text-[13.5px] font-medium leading-relaxed text-fg-muted">
        <div>
          <label htmlFor={emailId} className="mb-1.5 block text-[12.5px] font-semibold text-fg">{t("course.invite.email")}</label>
          <span className="relative block">
            <input
              id={emailId}
              type="email"
              autoComplete="off"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setConflict(false);
              }}
              onBlur={() => void look()}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void look();
                }
              }}
              aria-describedby={hintId}
              aria-invalid={current && REJECTED.has(lookup.state) ? true : undefined}
              className={cn(field, "h-10 py-0 pr-9")}
            />
            {current && lookup.state === "looking" ? <LoaderCircle aria-hidden className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-fg-subtle" /> : null}
          </span>
          <p id={hintId} role="status" className="m-0 mt-1.5 min-h-[18px] text-xs font-medium leading-snug">
            {current ? <LookupResult lookup={lookup} /> : null}
          </p>
        </div>
        <fieldset className="m-0 border-0 p-0">
          <legend className="mb-1.5 text-[12.5px] font-semibold text-fg">{t("course.invite.role")}</legend>
          <div className="grid grid-cols-2 gap-2.5 max-sm:grid-cols-1">
            {(["MANAGER", "EDITOR"] as const).map((r) => (
              <label
                key={r}
                className={cn(
                  "cursor-pointer rounded-[10px] px-3.5 py-3 text-[12.5px] font-normal leading-normal",
                  role === r ? "bg-brand-subtle/40 shadow-[inset_0_0_0_2px_var(--color-brand)]" : "shadow-[inset_0_0_0_1px_var(--color-line)]",
                )}
              >
                <span className="mb-1 flex items-center gap-2 text-[13.5px] font-semibold text-fg">
                  <input type="radio" name="invite-role" value={r} checked={role === r} onChange={() => setRole(r)} className="size-4 border-line-strong text-brand focus:ring-brand/30" />
                  {t(`courses.role.${r}`)}
                </span>
                {t(`course.invite.roleHint.${r}`)}
              </label>
            ))}
          </div>
        </fieldset>
        <p className="m-0">{t("course.invite.note")}</p>
        {conflict ? <p role="alert" className="m-0 text-[13px] font-bold text-bad">{t("course.invite.conflict")}</p> : null}
      </div>
    </StudioDialog>
  );
}
