import { ChevronDown, Lock } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/shared/ui/DropdownMenu";
import type { LabFileRole } from "@/shared/types/lab-project";
import { Tip } from "../../../ui/Tip";
import { AUTHOR_ROLES, ROLE_META } from "./role-meta";

export function RoleIcon({ role, className }: { role: LabFileRole; className?: string }) {
  const { icon: Icon, icon$ } = ROLE_META[role];
  return <Icon aria-hidden className={cn("size-3.5 shrink-0", icon$, className)} />;
}

const CHIP = "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-ctl bg-surface px-2 text-xs font-semibold text-fg ring-1 ring-inset ring-line-strong";

/**
 * A file's role as a small chip in the editor header: the author's four roles open as radio choices; a stack-owned file
 * is plain text with a lock, since nobody can change it.
 */
export function RoleChip({ role, locked, onRole, open, onOpenChange }: { role: LabFileRole; locked: boolean; onRole: (role: LabFileRole) => void; open?: boolean; onOpenChange?: (open: boolean) => void }) {
  const { t } = useTranslation("studio");
  if (role === "STACK") {
    return (
      <Tip label={t("editor.labProject.role.info.STACK")}>
        <button type="button" className={cn(CHIP, "text-fg-muted ring-line focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40")}>
          <Lock aria-hidden className="size-3.5 text-fg-subtle" />{t("editor.labProject.role.STACK")}
        </button>
      </Tip>
    );
  }
  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange}>
      <Tip label={t(`editor.labProject.role.info.${role}`)}>
        <DropdownMenuTrigger asChild>
          <button type="button" disabled={locked} aria-label={t("editor.labProject.file.roleLabel")} className={cn(CHIP, "transition-colors duration-fast hover:bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:opacity-55")}>
            <RoleIcon role={role} />{t(`editor.labProject.role.${role}`)}<ChevronDown aria-hidden className="size-3.5 text-fg-subtle" />
          </button>
        </DropdownMenuTrigger>
      </Tip>
      <DropdownMenuContent align="start" sideOffset={4} className="z-float w-52">
        <DropdownMenuRadioGroup value={role} onValueChange={(r) => onRole(r as LabFileRole)}>
          {AUTHOR_ROLES.map((r) => (
            <DropdownMenuRadioItem key={r} value={r}><RoleIcon role={r} />{t(`editor.labProject.role.${r}`)}</DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
