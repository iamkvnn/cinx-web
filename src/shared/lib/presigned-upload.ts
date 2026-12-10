import { CoursePresignedUrlApi } from "@/shared/api/endpoints/course-api";
import { LearningPresignedUrlApi } from "@/shared/api/endpoints/learning-api";
import { PresignedUrlApi } from "@/shared/api/endpoints/user-api";

type UploadOptions = {
  fallbackContentType?: string;
  prepareError?: string;
  uploadError?: string;
  /** "user" signs avatars (images only) through the profile service. */
  serviceType?: "user" | "course" | "learning";
};

const SIGNERS = {
  user: PresignedUrlApi.getPresignedUrl,
  course: CoursePresignedUrlApi.getPresignedUrl,
  learning: LearningPresignedUrlApi.getPresignedUrl,
};

export async function uploadFileWithPresignedUrl(file: File, options: UploadOptions = {}) {
  const contentType = file.type || options.fallbackContentType || "application/octet-stream";
  const response = await SIGNERS[options.serviceType || "user"]({ fileName: file.name, contentType });

  const presignedUrl = response.data?.presignedUrl;
  const fileKey = response.data?.fileKey;

  if (!presignedUrl || !fileKey) {
    throw new Error(response.message || options.prepareError || "Could not prepare file upload.");
  }


  const uploadResponse = await fetch(presignedUrl, {
    method: "PUT",
    body: file,
    headers: {
      "Content-Type": contentType,
      "x-amz-acl": "public-read",
    },
  });

  if (!uploadResponse.ok) {
    throw new Error(
      options.uploadError ||
        `File upload failed with status ${uploadResponse.status} ${uploadResponse.statusText}`.trim(),
    );
  }

  return fileKey;
}

// ── with progress and cancel (the course editor's background uploads) ─────────

export interface ProgressUploadOptions {
  /** called while the body goes up; `total` is the file size when the browser cannot tell */
  onProgress?: (loaded: number, total: number) => void;
  /** aborting the signal aborts the request, which then rejects with an AbortError */
  signal?: AbortSignal;
  fallbackContentType?: string;
}

export function isAbortError(error: unknown) {
  return error instanceof DOMException && error.name === "AbortError";
}

/**
 * PUTs a file to an already signed URL with XMLHttpRequest, because fetch cannot report upload progress.
 * Resolves when S3 answers 2xx; rejects with an Error (status in the message) or an AbortError.
 */
export function putWithProgress(presignedUrl: string, file: File, options: ProgressUploadOptions = {}): Promise<void> {
  const contentType = file.type || options.fallbackContentType || "application/octet-stream";
  return new Promise<void>((resolve, reject) => {
    if (options.signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const xhr = new XMLHttpRequest();
    const onAbort = () => xhr.abort();
    options.signal?.addEventListener("abort", onAbort, { once: true });
    const done = () => options.signal?.removeEventListener("abort", onAbort);

    xhr.open("PUT", presignedUrl);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.setRequestHeader("x-amz-acl", "public-read");
    xhr.upload.onprogress = (event) => options.onProgress?.(event.loaded, event.lengthComputable ? event.total : file.size);
    xhr.onload = () => {
      done();
      if (xhr.status >= 200 && xhr.status < 300) {
        options.onProgress?.(file.size, file.size);
        resolve();
      } else {
        reject(new Error(`File upload failed with status ${xhr.status} ${xhr.statusText}`.trim()));
      }
    };
    xhr.onerror = () => {
      done();
      reject(new Error("File upload failed: network error"));
    };
    xhr.onabort = () => {
      done();
      reject(new DOMException("Aborted", "AbortError"));
    };
    xhr.send(file);
  });
}
