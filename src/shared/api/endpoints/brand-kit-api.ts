import { apiClient } from "@/shared/api/client";
import type { ApiResponse } from "@/shared/types";
import type { SceneKind } from "@/shared/api/endpoints/lesson-draft-api";

/** The instructor's brand kit of learning (spec ai-lesson-styles, UC-AIS-01 and 02): one per account, up to three PowerPoint templates. */
const base = "/api/v1/learning/instructor/brand-kit";

export type BrandTemplateStatus = "READING" | "NEEDS_REVIEW" | "READY" | "FAILED";
export type BrandTemplateFailure = "MACROS" | "ENCRYPTED" | "INVALID_FILE" | "NO_MASTER" | "TOO_LARGE" | "READ_FAILED";
export type BrandTemplateWarning =
  | "SMARTART" | "CHART" | "TABLE" | "EFFECTS" | "UNSUPPORTED_IMAGE" | "GROUP_FLATTENED" | "UNSUPPORTED_SHAPE"
  | "STATIC_TEXT" | "ROTATION_IGNORED" | "TRUNCATED" | "TOO_MANY_LAYOUTS" | "TOO_MANY_IMAGES" | "UNSUPPORTED_OBJECT";

export type TemplateMapping = Record<SceneKind, number>;

/** The JSON members are null until the worker has read the file (`BrandTemplateResponse`); `layouts` follow the lesson style contract (`shared/types/lesson-style.ts` › `TemplateLayout`). */
export interface BrandTemplate {
  id: string;
  name: string;
  status: BrandTemplateStatus;
  failureCode: BrandTemplateFailure | null;
  /** width over height */
  aspect: number | null;
  layouts: unknown[] | null;
  mapping: TemplateMapping | null;
  theme: { colors: Record<string, string>; fonts: Record<string, string> } | null;
  /** a font the template names that the app does not carry, and the one drawn instead */
  replacedFonts: { from: string; to: string }[] | null;
  warnings: BrandTemplateWarning[] | null;
  createdAt: string;
}

/** A kit nobody has saved comes back with null name, logos and colours and version 0 (`BrandKitService.view`). */
export interface BrandKit {
  displayName: string | null;
  logoLightKey: string | null;
  logoDarkKey: string | null;
  brandColor: string | null;
  accentColor: string | null;
  version: number;
  updatedAt: string | null;
  templates: BrandTemplate[];
  /** object key → signed URL, for the logos and the images of the templates' layouts */
  assets: Record<string, string>;
}

export interface BrandKitPut {
  displayName: string | null;
  logoLightKey: string | null;
  logoDarkKey: string | null;
  brandColor: string | null;
  accentColor: string | null;
}

export interface BrandKitUpload {
  uploadUrl: string;
  fileKey: string;
}

export const BrandKitApi = {
  async get(options?: { signal?: AbortSignal }): Promise<ApiResponse<BrandKit>> {
    return apiClient.get(base, { signal: options?.signal });
  },
  /** The answer holds the colours the server adjusted for contrast. */
  async save(body: BrandKitPut): Promise<ApiResponse<BrandKit>> {
    return apiClient.put(base, body);
  },
  /** A private presigned PUT for a logo (image/png or image/jpeg, up to 2 MB) or a template (.pptx or .potx, up to 50 MB); send only the Content-Type, no ACL. */
  async uploadUrl(body: { purpose: "LOGO" | "TEMPLATE"; contentType: string; sizeBytes: number }): Promise<ApiResponse<BrandKitUpload>> {
    return apiClient.post(`${base}/uploads`, body);
  },
  /** Registers an uploaded file; the template is READING until it has been read. 409 "TEMPLATE_LIMIT" at the fourth template. */
  async addTemplate(body: { name: string; sourceKey: string }): Promise<ApiResponse<BrandTemplate>> {
    return apiClient.post(`${base}/templates`, body);
  },
  async saveMapping(id: string, mapping: TemplateMapping): Promise<ApiResponse<BrandTemplate>> {
    return apiClient.put(`${base}/templates/${encodeURIComponent(id)}/mapping`, { mapping });
  },
  async removeTemplate(id: string): Promise<void> {
    await apiClient.delete(`${base}/templates/${encodeURIComponent(id)}`);
  },
};
