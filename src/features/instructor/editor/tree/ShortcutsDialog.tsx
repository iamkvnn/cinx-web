import { useTranslation } from "react-i18next";
import { btn } from "../../ui/classes";
import { Kbd } from "../ui/Kbd";
import { StudioDialog } from "../../ui/StudioDialog";

/** [i18n key under editor.keys.row, the keys to press] */
const GROUPS: { group: "nav" | "edit" | "save" | "help"; rows: [string, string[]][] }[] = [
  { group: "nav", rows: [["prevNext", ["↑", "↓"]], ["open", ["↵"]], ["jump", ["⌘", "K"]], ["filter", ["/"]], ["nextEmpty", ["G", "N"]], ["nextLesson", ["J"]]] },
  { group: "edit", rows: [["add", ["N"]], ["rename", ["F2"]], ["move", ["⌥", "↑", "↓"]], ["delete", ["⌫"]], ["focus", ["F"]]] },
  { group: "save", rows: [["save", ["⌘", "S"]], ["saveNext", ["⌘", "↵"]], ["close", ["Esc"]]] },
  { group: "help", rows: [["keys", ["?"]]] },
];

/** "Phím tắt" (ew-editor ?keys). The same keys the tree and the top bar hint at. */
export function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation("studio");
  return (
    <StudioDialog
      title={t("editor.keys.title")}
      closeLabel={t("common.close")}
      onClose={onClose}
      className="w-[620px]"
      footer={<button type="button" onClick={onClose} className={btn("ghost")}>{t("common.close")}</button>}
    >
      <div className="grid grid-cols-2 gap-x-7 gap-y-[18px] px-5 py-4 max-sm:grid-cols-1">
        {GROUPS.map(({ group, rows }) => (
          <section key={group}>
            <h3 className="m-0 mb-2 text-xs font-semibold uppercase tracking-[.06em] text-fg-subtle">{t(`editor.keys.group.${group}`)}</h3>
            {rows.map(([row, keys]) => (
              <div key={row} className="flex min-h-8 items-center gap-2 text-[13px] font-medium">
                {t(`editor.keys.row.${row}`)}
                <span className="ml-auto inline-flex gap-1">{keys.map((k) => <Kbd key={k} className="h-[22px] min-w-[22px]">{k}</Kbd>)}</span>
              </div>
            ))}
          </section>
        ))}
      </div>
    </StudioDialog>
  );
}
