import { useTranslation } from "react-i18next";
import { Dialog, DialogContent } from "@/shared/ui/Dialog";
import { Kbd } from "@/shared/ui/Kbd";

const GROUPS: { title: string; keys: [string, string][] }[] = [
  { title: "work", keys: [["⌘P", "quickOpen"], ["⌘K", "palette"], ["⌘↵", "submit"], ["⌘S", "save"]] },
  { title: "layout", keys: [["⌘B", "side"], ["⌘J", "panel"], ["⌘⇧F", "full"], ["?", "sheet"]] },
  { title: "terminal", keys: [["⌃⇧`", "newTerm"], ["⌘\\", "split"], ["⌘I", "ask"]] },
];

/** "?": every key the lab workspace answers, grouped, so a newcomer finds them without reading a guide. */
export function Shortcuts({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useTranslation("player");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={t("lab.env.ide.keys.title")} description={t("lab.env.ide.keys.text")} size="lg">
        <div className="grid gap-6 sm:grid-cols-3">
          {GROUPS.map((g) => (
            <section key={g.title} className="flex flex-col gap-2">
              <h3 className="m-0 text-xs font-extrabold uppercase tracking-wide text-fg-muted">{t(`lab.env.ide.keys.group.${g.title}`)}</h3>
              <dl className="m-0 flex flex-col gap-1.5">
                {g.keys.map(([key, what]) => (
                  <div key={what} className="flex items-center justify-between gap-3 text-sm">
                    <dt className="text-fg">{t(`lab.env.ide.keys.${what}`)}</dt>
                    <dd className="m-0 shrink-0"><Kbd>{key}</Kbd></dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
