/** Personal keys belong to this host. An admin's self-hosted URL is only for the shared key. */
export const VOXCPM_URL = "https://tts.learnwithkoda.tech";

export async function voxCredentials(
  own: { key?: string; shared: boolean },
  studio: "library" | "trace",
  sharedCredentials: () => Promise<{ url?: string; key?: string }>,
) {
  if (own.key) return { url: VOXCPM_URL, key: own.key };
  if (!own.shared) return null;
  const { url, key } = await sharedCredentials();
  const address = url?.replace(/\/+$/, "");
  // Never forward a local server's credentials to the hosted service.
  if (studio === "library" && address !== VOXCPM_URL) return null;
  return address && key ? { url: address, key } : null;
}
