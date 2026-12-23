import { Sparkles, Wrench } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router";
import { useCompanionAvailable } from "@/features/instructor/companion/available";
import { btn } from "../../../../ui/classes";
import { useLabReload } from "./reload";

/** The chat box takes a message this long; check errors past it are cut. */
const MAX_ASK = 3500;

interface Props {
  /** "draft" starts a request the author finishes; "fix" carries the errors of the failed check */
  mode: "draft" | "fix";
  /** saves what is on screen first: CozX reads and writes the stored lab */
  flush: () => unknown;
  errors?: string;
  buttonClass?: string;
}

/**
 * "CozX viết nháp" / "Nhờ CozX sửa theo lỗi": saves, closes the lab workspace and puts the request in the CozX chat.
 * Nothing renders when CozX is unavailable to this instructor.
 */
export function CozxAskButton({ mode, flush, errors, buttonClass }: Props) {
  const { t } = useTranslation("studio");
  const available = useCompanionAvailable();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const leave = useLabReload((s) => s.leave);
  if (!available) return null;
  const Icon = mode === "fix" ? Wrench : Sparkles;
  const ask = async () => {
    try {
      await flush();
    } catch {
      return; // the editor already says why the save failed
    }
    const params = new URLSearchParams(search);
    params.delete("lab");
    const text = mode === "fix" ? `${t("editor.lab.cozx.askFix")}\n${errors ?? ""}`.slice(0, MAX_ASK) : `${t("editor.lab.cozx.askDraft")} `;
    leave();
    await navigate({ pathname, search: params.toString() }, { replace: true, state: { ask: text } });
  };
  return <button type="button" onClick={() => void ask()} className={buttonClass ?? btn("ghost", "md")}><Icon aria-hidden />{t(mode === "fix" ? "editor.lab.cozx.fix" : "editor.lab.start.draft")}</button>;
}
