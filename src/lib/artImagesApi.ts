/** Image Studio WebP pictures on the server. The list lives in `ArtImageStore`. */
import { request } from "./sync/api";
import { accessToken } from "./sync/session";
import { ArtImageStore, type ArtImage } from "./artImageStore";

const token = async () => (await accessToken()) ?? undefined;

const base64 = async (blob: Blob): Promise<string> => {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
};

/** Saves (or replaces, keeping its id) one WebP picture and shows it at once. */
export async function saveArtImage(id: string, category: string, webp: Blob): Promise<ArtImage & { created: boolean }> {
  const saved = await request<ArtImage & { created: boolean }>(`/art-images/${encodeURIComponent(id)}`, {
    method: "PUT",
    token: await token(),
    body: { data: await base64(webp), category },
    timeoutMs: 60_000,
  });
  ArtImageStore.put(saved);
  return saved;
}

/** Moves or deletes up to 500 WebP pictures at once. */
export async function bulkArtImages(ids: string[], action: "move" | "delete", category?: string): Promise<number> {
  const done = await request<{ changed: number }>("/art-images/bulk", { method: "POST", token: await token(), body: { ids, action, category } });
  if (action === "delete") ArtImageStore.drop(ids);
  else await ArtImageStore.refresh();
  return done.changed;
}
