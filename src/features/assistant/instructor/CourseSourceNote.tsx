import { useTranslation } from "react-i18next";

export function CourseSourceNote({ preview }: { preview: Record<string, unknown> }) {
  const { t } = useTranslation("assistant");
  const detail = typeof preview.aiContribution === "string" ? preview.aiContribution.trim() : "";
  if (!detail && Array.isArray(preview.sources) && preview.sources.length) return null;
  return (
    <small className="block rounded-lg bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">
      {detail ? t("instructor.aiContribution", { detail }) : t("instructor.aiNoSources")}
    </small>
  );
}
