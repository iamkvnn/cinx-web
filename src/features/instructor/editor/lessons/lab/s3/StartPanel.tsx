import { useState } from "react";
import { PencilLine, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { LabRuntimeId } from "@/shared/types/lab";
import { btn } from "../../../../ui/classes";
import { Field } from "../../../ui/fields";
import { Select } from "../../../ui/settings";
import { CozxAskButton } from "../cozx/AskButton";
import type { LabStudioSession } from "../use-lab-studio";
import { runtimeOf } from "./model";

const OFFERED: LabRuntimeId[] = ["python-3.12", "java-21", "cpp-gcc14", "node-22-js", "node-22-ts", "postgres-16"];

/** A lab with nothing in it starts calm: ask CozX in the chat, or take a blank page. */
export function StartPanel({ s, onBlank }: { s: LabStudioSession; onBlank: (runtimeId: LabRuntimeId) => void }) {
  const { t } = useTranslation("studio");
  const [rt, setRt] = useState<LabRuntimeId>(s.content?.languages[0]?.runtimeId ?? "python-3.12");
  return (
    <div className="grid min-h-full place-items-center p-6 max-sm:p-4">
      <div className="w-full max-w-2xl rounded-md border border-line bg-surface p-6 shadow-sm max-sm:p-4">
        <div className="mb-4 flex items-start gap-3">
          <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-ctl bg-ai-subtle text-ai [&_svg]:size-4.5"><Sparkles /></span>
          <span className="min-w-0">
            <h3 className="m-0 text-lg font-semibold">{t("editor.lab.start.heading")}</h3>
            <p className="m-0 mt-0.5 text-sm text-fg-muted">{t("editor.lab.start.intro")}</p>
          </span>
        </div>
        <Field id="s3-ai-lang" label={t("editor.lab.start.langLabel")} className="mb-5" info={t("editor.lab.start.langInfo")}>
          <Select id="s3-ai-lang" value={rt} onChange={(v) => setRt(v as LabRuntimeId)} options={OFFERED.map((id) => ({ value: id, label: runtimeOf(s.runtimes, id).label }))} className="sm:w-64" />
        </Field>
        <div className="flex flex-wrap items-center gap-2">
          <CozxAskButton mode="draft" flush={s.flush} buttonClass={btn("primary")} />
          <button type="button" onClick={() => onBlank(rt)} className={btn("ghost")}><PencilLine aria-hidden />{t("editor.lab.start.blank")}</button>
        </div>
      </div>
    </div>
  );
}
