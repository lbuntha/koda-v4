import { pictureMarkup } from "../../library/Picture";
import { isPhoto, photoUrl } from "../../library/photos";

const image = (src: string) => new Promise<HTMLImageElement | null>((done) => {
  const img = new Image();
  img.onload = () => done(img);
  img.onerror = () => done(null);
  if (src.startsWith("http")) img.crossOrigin = "anonymous";
  img.src = src;
});

/** A drawing made to stand alone as an image: it needs its namespace and a size. */
function standAlone(markup: string): string {
  const doc = new DOMParser().parseFromString(markup, "text/html").querySelector("svg");
  if (!doc) return "";
  const [, , w = 200, h = 128] = (doc.getAttribute("viewBox") ?? "").split(/[\s,]+/).map(Number);
  doc.setAttribute("width", String(w * 2));
  doc.setAttribute("height", String(h * 2));
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(doc))}`;
}

/** A book's cover picture for the 3D shelves, or null when it cannot be had now (offline). */
export async function coverImage(picture: string): Promise<HTMLImageElement | null> {
  /* A picture file (a skill's cover) is an image already. */
  if (/^(\/|https?:|data:)/.test(picture)) return image(picture);
  const src = isPhoto(picture) ? await photoUrl(picture) : standAlone(pictureMarkup(picture));
  return src ? image(src) : null;
}
