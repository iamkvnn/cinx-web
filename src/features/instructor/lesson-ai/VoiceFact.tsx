import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";
import { StudioDialog } from "../ui/StudioDialog";
import { VoicePicker } from "./VoicePicker";
import { VoiceDialog } from "./VoiceDialog";
import { useInstructorVoice } from "./voice-queries";

/** "Giọng đọc" in the permission card and the draft panel's foot: its name, and a dialog with the presets and the instructor's own voice. */
export function VoiceFact({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { t } = useTranslation("studio");
  const [open, setOpen] = useState(false);
  const [recording, setRecording] = useState(false);
  const own = useInstructorVoice(open);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex min-h-6 items-center gap-1 rounded-sm font-semibold text-fg hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 [&_svg]:size-3.5">
        {t(`lessonAi.voice.names.${value}`)}<ChevronDown aria-hidden />
      </button>
      {open ? (
        <StudioDialog title={t("lessonAi.voice.label")} closeLabel={t("lessonAi.voice.close")} onClose={() => setOpen(false)} className="w-135" initialFocus="[role=radio]">
          <div className="p-5">
            <VoicePicker value={value} onChange={(id) => { onChange(id); setOpen(false); }} own={own.data ?? null} loading={own.isPending} onManage={() => setRecording(true)} />
          </div>
          {recording && own.data ? <VoiceDialog voice={own.data} onUse={() => { onChange("own"); setRecording(false); setOpen(false); }} onClose={() => setRecording(false)} /> : null}
        </StudioDialog>
      ) : null}
    </>
  );
}
