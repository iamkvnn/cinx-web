import { useState, type CSSProperties, type ImgHTMLAttributes } from "react";

type ImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  src: string | { src: string };
  /** Fill the positioned parent, as next/image `fill` did. */
  fill?: boolean;
  /** Above-the-fold image: load eagerly with high priority. */
  priority?: boolean;
  /** Accepted for call-site compatibility; images are never optimized here. */
  unoptimized?: boolean;
};

const FILL_STYLE: CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%" };

/** A plain <img> that keeps next/image's call-site props (the old app set images.unoptimized). A broken source is hidden so the parent's background shows instead of the browser's broken-image icon. */
export function Image({ src, fill, priority, unoptimized: _unoptimized, style, loading, alt, onError, ...props }: ImageProps) {
  const url = typeof src === "string" ? src : src.src;
  const [failed, setFailed] = useState<string | null>(null);
  const broken = failed === url;
  return (
    <img
      {...props}
      alt={alt ?? ""}
      src={url}
      loading={priority ? "eager" : (loading ?? "lazy")}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      onError={(e) => {
        setFailed(url);
        onError?.(e);
      }}
      style={{ ...(fill ? FILL_STYLE : null), ...style, ...(broken ? { visibility: "hidden" } : null) }}
    />
  );
}
