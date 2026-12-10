/** Dev preview frames (`src/dev/preview-mode.ts`) are named `cinx-preview:<persona>:<state>`. */
export const PREVIEW_FRAME_PREFIX = "cinx-preview:";

/**
 * True inside a dev preview frame. Callers guard it with `import.meta.env.DEV`, so the
 * production build drops every preview branch.
 */
export function isPreviewFrame() {
  return window.name.startsWith(PREVIEW_FRAME_PREFIX);
}

/**
 * A flag of the preview frame named `cinx-preview:<persona>:<state>:<flags>`, flags joined by "+": a design proposal
 * shown beside the current screen before the operator approves it, or a fixture variant (`rest`, `many`). Dev builds only.
 */
export function previewProposal(flag: string) {
  return import.meta.env.DEV && isPreviewFrame() && (window.name.split(":")[3] ?? "").split("+").includes(flag);
}
