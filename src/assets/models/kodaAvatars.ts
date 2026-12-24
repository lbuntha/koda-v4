import { perAvatar } from "../../lib/avatars";

/** Each avatar's portrait, found by its file name: `koda-<id>-portrait.webp`. The bear came first: `koda-portrait.webp`. */
const files = import.meta.glob<string>("./koda*-portrait.webp", { eager: true, import: "default" });
export const KODA_PORTRAITS = perAvatar(({ id }) => files[id === "bear" ? "./koda-portrait.webp" : `./koda-${id}-portrait.webp`]);
