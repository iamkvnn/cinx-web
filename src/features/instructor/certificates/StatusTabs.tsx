import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { Segmented } from "@/shared/ui/Tabs";
import { CERT_STATUSES, type CertStatus } from "./certificate-data";

interface StatusTabsProps {
  value: CertStatus;
  /** undefined while a count loads: the number is left out, the segment still works */
  counts: Record<CertStatus, number | undefined>;
  hrefFor: (status: CertStatus) => string;
}

/** Chờ duyệt · Đã cấp · Từ chối: a view switch whose choice lives in the URL, so a pick replaces the entry. */
export function StatusTabs({ value, counts, hrefFor }: StatusTabsProps) {
  const { t } = useTranslation("studio");
  const navigate = useNavigate();
  return (
    <Segmented<CertStatus>
      aria-label={t("certPage.tabsLabel")}
      value={value}
      onChange={(status) => navigate(hrefFor(status), { replace: true })}
      options={CERT_STATUSES.map((status) => ({ value: status, label: t(`certPage.tabs.${status}`), count: counts[status] }))}
    />
  );
}
