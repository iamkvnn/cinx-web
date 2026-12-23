import { useTranslation } from "react-i18next";
import type { AiLessonBuild } from "@/shared/api/endpoints/ai-build-api";

export function BuildFailure({ build }: { build: AiLessonBuild }) {
  const { t } = useTranslation("studio");
  // Older builds may have stored the entire HTML response. Never render it.
  const error = build.error ?? "";
  const code = /^[A-Z_]{3,40}\b/.exec(error)?.[0] ?? "RENDER_FAILED";
  const reason = /getStaticCompositions|getting compositions|remotion/i.test(error)
    ? t("lessonAi.buildBundle") : t("lessonAi.buildError", { code });
  const minutes = Math.max(0, build.heldMinutes - (build.chargedMinutes ?? 0));
  return (
    <p role="alert" className="m-0 basis-full text-sm text-bad-strong">
      {reason} {t("lessonAi.buildFailedText", { minutes })}
    </p>
  );
}
