import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BrandKitApi, type BrandKit, type BrandKitPut, type BrandTemplate, type TemplateMapping } from "@/shared/api/endpoints/brand-kit-api";
import { isPreviewFrame } from "@/shared/config/preview";
import { templateName, templateType } from "./logo";

export const brandKitKey = ["instructor-brand-kit"] as const;

const READING_POLL_MS = 4000;

/** The signed-in instructor's brand kit, read again every few seconds while a template is being read. */
export function useBrandKit() {
  return useQuery({
    queryKey: brandKitKey,
    queryFn: async ({ signal }): Promise<BrandKit> => {
      const body = (await BrandKitApi.get({ signal })).data;
      if (!body) throw new Error("Empty brand kit response");
      return body;
    },
    refetchInterval: (query) => (query.state.data?.templates.some((template) => template.status === "READING") ? READING_POLL_MS : false),
    staleTime: 0,
    retry: false,
  });
}

/** PUT to the private presigned URL with the content type it was signed for and nothing else (no public ACL on a brand file). */
async function putFile(uploadUrl: string, body: Blob, contentType: string) {
  if (import.meta.env.DEV && isPreviewFrame()) return;
  const response = await fetch(uploadUrl, { method: "PUT", body, headers: { "Content-Type": contentType } });
  if (!response.ok) throw new Error(`Brand kit upload failed with status ${response.status}`);
}

async function upload(purpose: "LOGO" | "TEMPLATE", body: Blob, contentType: string) {
  const signed = (await BrandKitApi.uploadUrl({ purpose, contentType, sizeBytes: body.size })).data;
  if (!signed?.uploadUrl || !signed.fileKey) throw new Error("No upload URL");
  await putFile(signed.uploadUrl, body, contentType);
  return signed.fileKey;
}

export function useBrandKitActions() {
  const queryClient = useQueryClient();
  const replaceTemplate = (template: BrandTemplate) =>
    queryClient.setQueryData<BrandKit>(brandKitKey, (kit) => (kit ? { ...kit, templates: kit.templates.map((item) => (item.id === template.id ? template : item)) } : kit));
  return {
    /** The answer holds the colours the server adjusted. */
    save: useMutation({
      mutationFn: async (body: BrandKitPut) => {
        const saved = (await BrandKitApi.save(body)).data;
        if (!saved) throw new Error("Empty brand kit response");
        return saved;
      },
      onSuccess: (kit) => queryClient.setQueryData(brandKitKey, kit),
    }),
    uploadLogo: useMutation({ mutationFn: ({ blob, contentType }: { blob: Blob; contentType: string }) => upload("LOGO", blob, contentType) }),
    addTemplate: useMutation({
      mutationFn: async (file: File) => {
        const contentType = templateType(file);
        if (!contentType) throw new Error("Not a PowerPoint file");
        const sourceKey = await upload("TEMPLATE", file, contentType);
        const template = (await BrandKitApi.addTemplate({ name: templateName(file), sourceKey })).data;
        if (!template) throw new Error("Empty template response");
        return template;
      },
      onSuccess: (template) => queryClient.setQueryData<BrandKit>(brandKitKey, (kit) => (kit ? { ...kit, templates: [...kit.templates, template] } : kit)),
    }),
    saveMapping: useMutation({
      mutationFn: async ({ id, mapping }: { id: string; mapping: TemplateMapping }) => {
        const template = (await BrandKitApi.saveMapping(id, mapping)).data;
        if (!template) throw new Error("Empty template response");
        return template;
      },
      onSuccess: replaceTemplate,
    }),
    removeTemplate: useMutation({
      mutationFn: (id: string) => BrandKitApi.removeTemplate(id),
      onSuccess: (_void, id) => queryClient.setQueryData<BrandKit>(brandKitKey, (kit) => (kit ? { ...kit, templates: kit.templates.filter((item) => item.id !== id) } : kit)),
    }),
  };
}
