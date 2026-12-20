import { beforeEach, describe, expect, it, vi } from "vitest";
import { CoursePresignedUrlApi } from "@/shared/api/endpoints/course-api";
import { putWithProgress } from "@/shared/lib/presigned-upload";
import { UploadStore } from "./upload-store";

vi.mock("@/shared/api/endpoints/course-api", () => ({ CoursePresignedUrlApi: { getPresignedUrl: vi.fn() } }));
vi.mock("@/shared/lib/presigned-upload", () => ({ putWithProgress: vi.fn(), isAbortError: (e: unknown) => (e as Error)?.name === "AbortError" }));

const presign = vi.mocked(CoursePresignedUrlApi.getPresignedUrl);
const put = vi.mocked(putWithProgress);
const file = (name: string) => new File(["bytes"], name, { type: "video/mp4" });

beforeEach(() => {
  presign.mockReset();
  put.mockReset();
  presign.mockImplementation(async ({ fileName }) => ({ status: 200, message: "ok", data: { presignedUrl: `https://s3.test/${fileName}`, fileKey: `courses/${fileName}` } } as never));
  put.mockResolvedValue(undefined);
});

describe("UploadStore (TC-STU-02-01)", () => {
  it("TC-STU-02-01 two files transfer at once, the third waits for a slot, and a failed attach keeps the file for retry", async () => {
    const store = new UploadStore();
    const link = vi.fn<(key: string) => Promise<void>>().mockRejectedValueOnce(new Error("attach failed")).mockResolvedValue(undefined);
    const first = store.start({ file: file("a.mp4"), kind: "video", link });
    store.start({ file: file("b.mp4"), kind: "video", link: vi.fn().mockResolvedValue(undefined) });
    store.start({ file: file("c.mp4"), kind: "video", link: vi.fn().mockResolvedValue(undefined) });

    // only two presigned URLs are asked while two are in flight
    expect(presign).toHaveBeenCalledTimes(2);
    expect(store.getSnapshot().map((j) => j.status)).toEqual(["uploading", "uploading", "queued"]);

    // the failed attach frees a slot, so the third file starts; the failed one waits for retry
    await vi.waitFor(() => expect(store.getSnapshot()[0].failedAt).toBe("link"));
    expect(presign).toHaveBeenCalledTimes(3);
    expect(store.getSnapshot()[0].status).toBe("error");
    expect(link).toHaveBeenCalledWith("courses/a.mp4");

    store.retry(first);
    await vi.waitFor(() => expect(store.getSnapshot().find((j) => j.id === first)!.status).toBe("done"));
    // the transfer already succeeded: the retry links the same key and does not upload the file again
    expect(presign).toHaveBeenCalledTimes(3);
    expect(put).toHaveBeenCalledTimes(3);
    expect(link).toHaveBeenNthCalledWith(2, "courses/a.mp4");
  });

  it("TC-STU-02-01.1 a dropped transfer is reported as failed at the upload, and retry starts it again from zero", async () => {
    const store = new UploadStore();
    put.mockRejectedValueOnce(new Error("connection reset"));
    const id = store.start({ file: file("d.mp4"), kind: "video", link: vi.fn().mockResolvedValue(undefined) });
    await vi.waitFor(() => expect(store.getSnapshot().find((j) => j.id === id)!.status).toBe("error"));
    expect(store.getSnapshot().find((j) => j.id === id)!.failedAt).toBe("upload");

    store.retry(id);
    await vi.waitFor(() => expect(store.getSnapshot().find((j) => j.id === id)!.status).toBe("done"));
    expect(presign).toHaveBeenCalledTimes(2);
    expect(put).toHaveBeenCalledTimes(2);
  });
});
