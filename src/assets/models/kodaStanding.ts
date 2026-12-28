import { perAvatar } from "../../lib/avatars";

/** Each avatar standing still, found by its file name. */
const files = import.meta.glob<string>("./full-body/koda-full-*.webp", { eager: true, import: "default" });
export const KODA_STANDING = perAvatar(({ id }) => files[`./full-body/koda-full-${id}.webp`]);
