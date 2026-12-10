import { previewProposal } from "@/shared/config/preview";

/** A dev preview frame flag: `au-fill`, `au-busy`, `au-err-<CODE>` … (never true in a production build). */
export const preview = (flag: string) => previewProposal(flag);

const ERR = "au-err-";

/** The error code a preview frame seeds (`au-err-INVALID_CREDENTIALS`), so a failure can be reviewed without a server. */
export function previewErrorCode(): string | undefined {
  if (!import.meta.env.DEV) return undefined;
  const flags = (window.name.split(":")[3] ?? "").split("+");
  return flags.find((flag) => flag.startsWith(ERR))?.slice(ERR.length);
}
