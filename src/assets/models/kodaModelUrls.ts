import { perAvatar } from "../../lib/avatars";

/** Each avatar's 3D model, found by its file name: `koda-<id>.glb`. The bear came first: `koda.glb`. */
const files = import.meta.glob<string>("./koda*.glb", { eager: true, query: "?url", import: "default" });
export const KODA_MODEL_URLS = perAvatar(({ id }) => files[id === "bear" ? "./koda.glb" : `./koda-${id}.glb`]);
