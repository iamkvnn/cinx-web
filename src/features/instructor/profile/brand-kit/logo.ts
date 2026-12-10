export const LOGO_MAX_BYTES = 2 * 1024 * 1024;
export const TEMPLATE_MAX_BYTES = 50 * 1024 * 1024;

export type FileProblem = "type" | "size" | "read";
export type LogoFile = { blob: Blob; contentType: "image/png" | "image/jpeg" };

const SVG_SIDE = 1024;

/** A user-chosen SVG is drawn to a canvas and sent as PNG: an <img> never runs the SVG's script, and the server stores no SVG (BR-AIS-06). */
function rasterise(file: File): Promise<Blob | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const natural = Math.max(image.naturalWidth, image.naturalHeight);
      const scale = natural ? SVG_SIDE / natural : 1;
      const width = Math.round((image.naturalWidth || SVG_SIDE / 2) * scale);
      const height = Math.round((image.naturalHeight || SVG_SIDE / 2) * scale);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      canvas.getContext("2d")?.drawImage(image, 0, 0, width, height);
      canvas.toBlob((blob) => resolve(blob), "image/png");
      URL.revokeObjectURL(url);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    image.src = url;
  });
}

/** PNG and JPEG go up as they are; an SVG becomes a PNG first. Everything else, and anything over 2 MB, is refused. */
export async function prepareLogo(file: File): Promise<LogoFile | FileProblem> {
  const name = file.name.toLowerCase();
  if (file.type === "image/png" || file.type === "image/jpeg") {
    return file.size > LOGO_MAX_BYTES ? "size" : { blob: file, contentType: file.type };
  }
  if (file.type === "image/svg+xml" || name.endsWith(".svg")) {
    if (file.size > LOGO_MAX_BYTES) return "size";
    const png = await rasterise(file);
    if (!png) return "read";
    return png.size > LOGO_MAX_BYTES ? "size" : { blob: png, contentType: "image/png" };
  }
  return "type";
}

const PPTX = "application/vnd.openxmlformats-officedocument.presentationml.presentation";
const POTX = "application/vnd.openxmlformats-officedocument.presentationml.template";

/** The content type the upload is signed for, from the extension (browsers leave .potx empty); null when it is neither. */
export function templateType(file: File): string | null {
  const name = file.name.toLowerCase();
  return name.endsWith(".pptx") ? PPTX : name.endsWith(".potx") ? POTX : null;
}

export const templateName = (file: File) => file.name.replace(/\.(pptx|potx)$/i, "").trim().slice(0, 100) || "Template";

/**
 * The logo's two main colours, for the brand and the accent the kit suggests (UC-AIS-01 step 2): the pixels are drawn
 * small, near-white, near-black and grey pixels are left out, the rest are grouped by hue, and the two biggest groups of
 * clearly different hue win. Null when the logo has no colour to offer (a black or grey mark).
 */
export function logoColors(blob: Blob): Promise<{ brand: string; accent: string | null } | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const image = new Image();
    image.onload = () => {
      const side = 48;
      const canvas = document.createElement("canvas");
      canvas.width = side;
      canvas.height = side;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      URL.revokeObjectURL(url);
      if (!context) return resolve(null);
      context.drawImage(image, 0, 0, side, side);
      const data = context.getImageData(0, 0, side, side).data;
      const groups = new Map<number, { n: number; r: number; g: number; b: number }>();
      for (let i = 0; i < data.length; i += 4) {
        const [r, g, b, a] = [data[i], data[i + 1], data[i + 2], data[i + 3]];
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        if (a < 200 || max < 40 || min > 225 || max - min < 40) continue;
        const hue = hueOf(r, g, b, max, min);
        const bucket = Math.round(hue / 20) % 18;
        const group = groups.get(bucket) ?? { n: 0, r: 0, g: 0, b: 0 };
        groups.set(bucket, { n: group.n + 1, r: group.r + r, g: group.g + g, b: group.b + b });
      }
      const ranked = [...groups.entries()].sort((x, y) => y[1].n - x[1].n);
      if (!ranked.length || ranked[0][1].n < 12) return resolve(null);
      const hex = ({ n, r, g, b }: { n: number; r: number; g: number; b: number }) =>
        `#${[r, g, b].map((sum) => Math.round(sum / n).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
      const [first, ...rest] = ranked;
      // an accent needs a hue at least 60° away from the brand, and enough pixels to be part of the design
      const second = rest.find(([bucket, group]) => Math.min(Math.abs(bucket - first[0]), 18 - Math.abs(bucket - first[0])) >= 3 && group.n >= 8);
      resolve({ brand: hex(first[1]), accent: second ? hex(second[1]) : null });
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    image.src = url;
  });
}

function hueOf(r: number, g: number, b: number, max: number, min: number) {
  const d = max - min;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}
