import type { OptionDraft } from "./OptionList";

let seq = 0;

/** A fresh answer option with a client-side key (never sent to the server). */
export const newOption = (patch: Partial<OptionDraft> = {}): OptionDraft => ({ key: `o${++seq}`, text: "", correct: false, match: "", ...patch });
