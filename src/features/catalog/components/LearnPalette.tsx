import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { BookOpen, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLearnerCommands } from "@/features/catalog/lib/learner-commands";
import { useCourseSearch } from "@/features/catalog/lib/use-course-search";
import { CommandPalette, type CommandSection } from "@/shared/ui/CommandPalette";
import { useCommandPalette } from "@/shared/ui/command-palette-store";
import { useHotkey } from "@/shared/ui/use-hotkey";

const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** The learner's ⌘K palette: quick commands (signed in), matching courses, and "search all" for the typed text. */
export function LearnPalette({ signedIn }: { signedIn: boolean }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { open, setOpen } = useCommandPalette();
  const [query, setQuery] = useState("");
  const commands = useLearnerCommands();
  const { courses, loading } = useCourseSearch(open ? query : "");
  useHotkey("mod+k", () => setOpen(!useCommandPalette.getState().open));

  const sections = useMemo<CommandSection[]>(() => {
    const q = fold(query.trim());
    const out: CommandSection[] = [];
    const shown = signedIn ? commands.filter((c) => !q || fold(c.label).includes(q)) : [];
    if (shown.length) out.push({ heading: t("ux.palette.commands"), items: shown });
    if (courses.length) {
      out.push({
        heading: t("ux.palette.courses"),
        items: courses.map((c) => ({ id: `course-${c.id}`, label: c.title ?? "", icon: BookOpen, hint: c.instructor?.name, onSelect: () => navigate(`/courses/${c.id}`) })),
      });
    }
    if (q) {
      out.push({
        heading: t("ux.palette.pages"),
        items: [{ id: "search-all", label: t("nav.searchFor", { q: query.trim() }), icon: Search, onSelect: () => navigate(`/courses?query=${encodeURIComponent(query.trim())}`) }],
      });
    }
    return out;
  }, [commands, courses, navigate, query, signedIn, t]);

  return (
    <CommandPalette
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
      sections={sections}
      onQueryChange={setQuery}
      loading={loading}
    />
  );
}
