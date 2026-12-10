import type { Persona, PreviewState } from "../fixtures/types";

/** One column of a pair: the current screen or a proposal, opened as a preview frame. */
export type ReviewVariant = {
  label: string;
  /** Proposal and fixture flags for `previewProposal`, "+" between them; none is the current screen. */
  flags?: string;
  state?: PreviewState;
  /** Overrides the pair's path or persona, for a proposal that lives elsewhere. */
  path?: string;
  persona?: Persona;
};

/** What the operator compares in one row: the same screen under each variant. */
export type ReviewPair = {
  title: string;
  path: string;
  persona: Persona;
  /** What to look at, in a line or two. */
  note?: string;
  /** The operator's answer once given, verbatim. */
  decision?: string;
  variants: ReviewVariant[];
};

/**
 * A flow's review board: its in-progress previews side by side. It lives while the flow designs and is
 * deleted when the flow closes; each round's contact sheet stays in `claude-dev/<flow>/check/`.
 */
export type ReviewBoard = {
  id: string;
  /** The flow folder, `claude-dev/<flow>/`. */
  flow: string;
  title: string;
  intro?: string;
  pairs: ReviewPair[];
};
