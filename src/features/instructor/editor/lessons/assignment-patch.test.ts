import { expect, it } from "vitest";
import { assignmentUpdate } from "./assignment-patch";

const file = { fileName: "a.zip", fileKey: "a", fileSize: 1, fileType: "application/zip" };

it("does not overwrite the latest brief when a slow upload finishes", () => {
  expect(assignmentUpdate({ initialDescription: "old", addAttachment: file }, [file])).toEqual({ attachments: [file] });
});

it("distinguishes deleting the last attachment from editing the brief", () => {
  expect(assignmentUpdate({ removeAttachmentId: "1" }, [])).toEqual({ attachments: [] });
  expect(assignmentUpdate({ description: "new" }, [file])).toEqual({ description: "new" });
});
