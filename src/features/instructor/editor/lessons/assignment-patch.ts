import type { AttachmentDto, UpdateAssignmentLessonRequest } from "@/shared/types";

export interface AssignmentPatch {
  description?: string;
  initialDescription?: string;
  addAttachment?: AttachmentDto;
  removeAttachmentId?: string;
}

/** The description captured when an upload starts is only for creating the assignment. */
export function assignmentUpdate(patch: AssignmentPatch, attachments: AttachmentDto[]): UpdateAssignmentLessonRequest {
  return {
    ...(patch.description !== undefined ? { description: patch.description } : {}),
    ...(patch.addAttachment || patch.removeAttachmentId ? { attachments } : {}),
  };
}
