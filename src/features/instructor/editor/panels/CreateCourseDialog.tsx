import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { LoaderCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { CourseApi } from "@/shared/api/endpoints/course-api";
import { toApiError } from "@/shared/api/errors";
import { useToastStore } from "@/shared/stores/toast-store";
import { useCategories, useCoursesRefresh } from "../../courses/courses-data";
import { btn } from "../../ui/classes";
import { ConfirmDialog } from "../../ui/ConfirmDialog";
import { StudioDialog } from "../../ui/StudioDialog";
import { editorPath } from "../editor-model";
import { TITLE_MAX, TITLE_MIN } from "../lib/course-form";
import { groupDigits, parseMoney } from "../lib/format";
import { inputClass } from "../ui/field-classes";
import { Field } from "../ui/fields";
import { STUDIO_SELECT } from "../ui/settings";
import { Select, SelectItem } from "@/shared/ui/Field";
import { cn } from "@/shared/lib/utils";

type FieldName = "title" | "categoryId" | "description" | "price";

/** The server's field name for each form field (CreateCourseRequest). */
const FIELDS: FieldName[] = ["title", "categoryId", "description", "price"];

/** Four fields, then the editor opens at the intro page; 400 shows under the field, 403 INSTRUCTOR_NOT_VERIFIED has no retry. */
export function CreateCourseDialog({ onClose }: { onClose: () => void }) {
  const { t, i18n } = useTranslation("studio");
  const navigate = useNavigate();
  const categories = useCategories();
  const refresh = useCoursesRefresh();
  const addToast = useToastStore((s) => s.addToast);
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [busy, setBusy] = useState(false);
  const [server, setServer] = useState<Partial<Record<FieldName, string>>>({});
  const [notVerified, setNotVerified] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const closeRef = useRef(onClose);
  const confirmingRef = useRef(false);
  const touched = Boolean(title.trim() || categoryId || description.trim() || price);
  // closing with anything typed asks first: Esc, the scrim, the X and Cancel all come here
  const requestClose = () => (touched ? setConfirmClose(true) : onClose());
  useEffect(() => {
    closeRef.current = busy || confirmClose ? () => undefined : requestClose;
    confirmingRef.current = confirmClose;
  });

  // opened by the URL (?new=1 on load) the dialog can mount before the page holds focus: keep focus and Esc inside it anyway
  useEffect(() => {
    const inside = (node: EventTarget | null) => node instanceof Node && Boolean(titleRef.current?.closest("[role=dialog]")?.contains(node));
    let placing = false;
    const place = () => {
      // another focus trap may answer each move with its own: one try, or the two call each other without end
      if (confirmingRef.current || placing) return;
      placing = true;
      if (!inside(document.activeElement)) titleRef.current?.focus();
      placing = false;
    };
    const onFocusIn = (e: FocusEvent) => {
      if (!confirmingRef.current && !inside(e.target)) place();
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape" && !inside(e.target)) closeRef.current();
    };
    const frame = requestAnimationFrame(place);
    window.addEventListener("focus", place);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("focus", place);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const titleLength = title.trim().length;
  const priceValue = parseMoney(price);
  const ready = titleLength >= TITLE_MIN && titleLength <= TITLE_MAX && Boolean(categoryId) && Boolean(description.trim()) && priceValue !== null && priceValue > 0;

  const missing = [
    titleLength < TITLE_MIN ? t("editor.create.missingName", { n: TITLE_MIN }) : titleLength > TITLE_MAX ? t("editor.create.tooLong", { n: TITLE_MAX }) : null,
    categoryId ? null : t("editor.create.missingCategory"),
    description.trim() ? null : t("editor.create.missingDescription"),
    priceValue !== null && priceValue > 0 ? null : t("editor.create.missingPrice"),
  ].filter((x): x is string => x !== null);

  async function submit() {
    if (!ready || busy) return;
    setBusy(true);
    setServer({});
    setNotVerified(false);
    try {
      const res = await CourseApi.createCourse({
        title: title.trim(),
        description: description.trim(),
        categoryId,
        price: priceValue!,
        isInSubscription: false,
        hasCertificate: false,
      });
      const id = res.data?.id;
      if (!id) throw new Error("No id in the create response");
      void refresh();
      onClose();
      void navigate(editorPath(id, { kind: "page", page: "intro" }));
    } catch (error) {
      const e = toApiError(error);
      if (e?.status === 403 && e.code === "INSTRUCTOR_NOT_VERIFIED") setNotVerified(true);
      else if (e?.status === 400 && e.body.errors?.length) {
        const next: Partial<Record<FieldName, string>> = {};
        for (const item of e.body.errors) {
          const name = FIELDS.find((f) => f === item.field);
          if (name && !next[name]) next[name] = item.message;
        }
        setServer(next);
        if (!Object.keys(next).length) addToast(t("editor.create.failed"), "error");
      } else addToast(t("editor.create.failed"), "error");
      setBusy(false);
    }
  }

  return (
    <StudioDialog
      title={t("editor.create.title")}
      closeLabel={t("common.close")}
      onClose={() => (busy || confirmClose ? undefined : requestClose())}
      className="w-[540px]"
      footer={
        <>
          <button type="button" onClick={requestClose} disabled={busy} className={btn("ghost")}>{t("common.cancel")}</button>
          <button type="button" onClick={() => void submit()} disabled={!ready || busy || notVerified} aria-busy={busy} className={btn("primary")}>
            {busy ? <LoaderCircle aria-hidden className="animate-spin motion-reduce:animate-none" /> : null}
            {busy ? t("editor.create.submitting") : t("editor.create.submit")}
          </button>
        </>
      }
    >
      <form
        className="grid px-5 pb-1 pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <fieldset disabled={busy} className="m-0 min-w-0 border-0 p-0">
          <Field id="create-title" label={t("editor.create.name")} hint={t("editor.create.nameHint")} error={server.title} counter={`${titleLength}/${TITLE_MAX}`}>
            <input ref={titleRef} id="create-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={TITLE_MAX + 20} aria-describedby="create-title-d" aria-invalid={Boolean(server.title) || undefined} className={inputClass(Boolean(server.title))} />
          </Field>
          <Field id="create-category" label={t("editor.create.category")} error={server.categoryId}>
            <Select id="create-category" value={categoryId} onValueChange={setCategoryId} placeholder={t("editor.create.categoryPlaceholder")} aria-describedby="create-category-d" aria-invalid={Boolean(server.categoryId) || undefined} className={cn(STUDIO_SELECT, "aria-invalid:ring-bad")}>
              {(categories.data ?? []).filter((c) => c.id).map((c) => (
                <SelectItem key={c.id} value={c.id ?? ""}>{c.name}</SelectItem>
              ))}
            </Select>
          </Field>
          <Field id="create-description" label={t("editor.create.description")} error={server.description}>
            <textarea id="create-description" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder={t("editor.create.descriptionPlaceholder")} aria-describedby="create-description-d" aria-invalid={Boolean(server.description) || undefined} className={inputClass(Boolean(server.description), "min-h-[84px] resize-y")} />
          </Field>
          <Field id="create-price" label={t("editor.create.price")} note="₫" error={server.price}>
            <input id="create-price" inputMode="numeric" value={groupDigits(price, i18n.language)} onChange={(e) => setPrice(String(parseMoney(e.target.value) ?? ""))} aria-describedby="create-price-d" aria-invalid={Boolean(server.price) || undefined} className={inputClass(Boolean(server.price), "tabular-nums")} />
          </Field>
        </fieldset>
        {notVerified ? <p role="alert" className="m-0 mb-3 text-[13px] font-semibold text-bad">{t("editor.create.notVerified")}</p> : null}
        {missing.length ? <p className="m-0 pb-2 text-sm font-semibold text-fg-muted">{t("editor.create.missing", { list: missing.join(", ") })}</p> : null}
        <p className="m-0 pb-3 text-[13px] font-medium leading-relaxed text-fg-muted">{t("editor.create.note")}</p>
        <button type="submit" hidden />
      </form>
      {confirmClose ? (
        <ConfirmDialog title={t("editor.create.discardTitle")} confirmLabel={t("editor.create.discardConfirm")} tone="badSolid" onConfirm={async () => onClose()} onClose={() => setConfirmClose(false)}>
          <p className="m-0">{t("editor.create.discardBody")}</p>
        </ConfirmDialog>
      ) : null}
    </StudioDialog>
  );
}
