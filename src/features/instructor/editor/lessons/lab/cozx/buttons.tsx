import type { LabEnvSession } from "../environment/use-lab-env-studio";
import type { LabProjectSession } from "../project/use-lab-project-studio";
import type { LabStudioSession } from "../use-lab-studio";
import { CozxAskButton } from "./AskButton";
import { codeErrors, environmentErrors, projectErrors } from "./errors";

/** "Nhờ CozX sửa theo lỗi" for a CODE lab whose check failed. */
export function CodeFixButton({ s, buttonClass }: { s: LabStudioSession; buttonClass?: string }) {
  const c = s.content;
  if (!c || s.locked || s.checkState !== "failed") return null;
  const errors = codeErrors(c, s.validation);
  return errors ? <CozxAskButton mode="fix" flush={s.flush} errors={errors} buttonClass={buttonClass} /> : null;
}

/** CozX for a PROJECT lab: a draft from a description, or a fix of a failed check. */
export function ProjectAiButton({ s, mode, buttonClass }: { s: LabProjectSession; mode: "draft" | "fix"; buttonClass?: string }) {
  if (!s.content || s.locked) return null;
  const errors = mode === "fix" && s.checkState === "failed" ? projectErrors(s.validation) : "";
  if (mode === "fix" && !errors) return null;
  return <CozxAskButton mode={mode} flush={s.flush} errors={errors} buttonClass={buttonClass} />;
}

/** CozX for an ENVIRONMENT lab: a draft from a description, or a fix of a failed check. */
export function EnvAiButton({ s, mode, buttonClass }: { s: LabEnvSession; mode: "draft" | "fix"; buttonClass?: string }) {
  if (!s.content || s.locked) return null;
  const errors = mode === "fix" && s.checkState === "failed" ? environmentErrors(s.content.steps, s.validation) : "";
  if (mode === "fix" && !errors) return null;
  return <CozxAskButton mode={mode} flush={s.flush} errors={errors} buttonClass={buttonClass} />;
}
