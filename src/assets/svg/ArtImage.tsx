import React, { useState } from "react";

import { ArtImageStore, type ArtImage as ArtImageMeta } from "../../lib/artImageStore";

interface ArtImageProps {
  image: ArtImageMeta;
  size?: number | string;
  className?: string;
  title?: string;
  /** Fill the box and crop (a banner), instead of fitting inside it (an avatar). */
  cover?: boolean | number;
  /** Drawn if the picture cannot load (offline and never seen): an older SVG of the same id, or the caller's fallback. */
  onFail?: React.ReactNode;
}

/**
 * One Image Studio WebP picture, drawn like an SVG asset: same box, same size.
 *
 * Lazy and async, so a shop of hundreds only fetches what is on screen; the
 * URL is immutable per revision, so the browser keeps it for offline use.
 */
export function ArtImage({ image, size = 48, className = "", title, cover, onFail = null }: ArtImageProps) {
  const [failed, setFailed] = useState<number | null>(null);
  if (failed === image.rev) return <>{onFail}</>;
  return (
    <img
      src={ArtImageStore.url(image)}
      alt={title ?? ""}
      aria-hidden={title ? undefined : true}
      width={image.w || undefined}
      height={image.h || undefined}
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={() => setFailed(image.rev)}
      className={`inline-block shrink-0 select-none ${cover ? "object-cover" : "object-contain"} ${className}`}
      style={{ width: size, height: size }}
      data-art-image={image.id}
    />
  );
}
