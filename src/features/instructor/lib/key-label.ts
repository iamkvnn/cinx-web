import { modKeyLabel } from "@/shared/ui/use-hotkey";

/** A shortcut written with Mac symbols, renamed to this machine's keys: "⌘⇧↵" reads "Ctrl+Shift+↵" off Apple. */
export const keyLabel = (keys: string) => (modKeyLabel === "⌘" ? keys : keys.replace(/⌘/g, "Ctrl+").replace(/⇧/g, "Shift+").replace(/\+$/, ""));
