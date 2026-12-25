import type { BufferGeometry, Mesh } from "three";
import type { KodaAvatarId } from "../../../../lib/kodaAvatarIds";
import { bake, coarsen } from "../bake";
import { AVATAR_CLOTHES } from "./clothes";
import { loadKodaAvatar } from "./loadAvatar";

/** How far a seated Koda's feet are below the seat (as in the actor). */
const SIT_HIP = 0.44;
/** Paws forward on a wheel, or resting on the lap. */
const ARMS = {
  drive: [{ x: -1.2, z: -0.12 }, { x: -1.2, z: 0.12 }],
  ride: [{ x: -0.5, z: 0 }, { x: -0.5, z: 0 }],
} as const;

/**
 * Someone sitting in a car, a bus or a boat: posed once and drawn as one light
 * shape, the seat at the origin and looking to +z. Clone it (`mesh.clone()`)
 * for more of the same. Null when the model could not be loaded.
 */
export async function createRider(three: typeof import("three"), avatar: KodaAvatarId, doing: keyof typeof ARMS, signal: AbortSignal): Promise<Mesh | null> {
  const clothes = AVATAR_CLOTHES[avatar];
  const model = await loadKodaAvatar(three, avatar, signal, { pants: clothes.suit, shoes: clothes.shoe });
  if (signal.aborted || model.standIn) {
    model.dispose();
    return null;
  }
  model.setPose({ sit: 1, arms: [...ARMS[doing]], armsBy: 1 });
  /* The pose moves the model's own root: bake from a holder, so that is kept. */
  const holder = new three.Group();
  holder.add(model.root);
  const rider = bake(holder);
  const full: BufferGeometry = rider.geometry;
  rider.geometry = coarsen(full, 0.06).translate(0, -SIT_HIP, 0);
  full.dispose();
  rider.castShadow = false;
  rider.name = "rider";
  return rider;
}
