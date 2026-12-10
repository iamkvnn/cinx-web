import { localeOf } from "@/shared/i18n";

/** The size of a text in KB, as the editors' limits count it: "1,5 KB". */
export const kb = (text: string) => `${(new Blob([text]).size / 1024).toLocaleString(localeOf(), { maximumFractionDigits: 1 })} KB`;

export const lineCount = (text: string) => (text ? text.replace(/\n$/, "").split("\n").length : 0);
