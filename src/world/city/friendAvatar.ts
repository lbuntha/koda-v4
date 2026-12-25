import type { Group } from "three";
import { KODA_AVATAR_IDS } from "../../lib/kodaAvatarIds";
import type { CityAppearance } from "../../lib/presence/types";
import { ShopAPI } from "../../lib/shop";
import { outfitFromItems } from "../../lib/wardrobe";
import type { ActorPose } from "../../skills/kit/world3d/avatar/actor";
import { AVATAR_CLOTHES } from "../../skills/kit/world3d/avatar/clothes";
import { driveAvatar } from "../../skills/kit/world3d/avatar/drive";
import { loadKodaAvatar, type AvatarPoseInput, type KodaAvatarHandle } from "../../skills/kit/world3d/avatar/loadAvatar";

/** The actor owns the route. Changing its clothes only replaces the visual rig. */
export function friendAvatar(three: typeof import("three"), world: Group, fallback: Group) {
  let key = "";
  let loading: AbortController | undefined;
  let rig: KodaAvatarHandle | undefined;

  function clear() {
    loading?.abort();
    loading = undefined;
    if (rig) {
      world.remove(rig.root);
      rig.dispose();
      rig = undefined;
    }
    fallback.visible = true;
    key = "";
  }

  function dress(appearance?: CityAppearance) {
    const next = appearance ? JSON.stringify(appearance) : "";
    if (key === next) return;
    clear();
    if (!appearance || !KODA_AVATAR_IDS.includes(appearance.avatar)) return;
    key = next;
    const { avatar, items } = appearance;
    const base = AVATAR_CLOTHES[avatar];
    const outfit = outfitFromItems(items.map((id) => ShopAPI.item(id)));
    loading = new AbortController();
    const { signal } = loading;
    void loadKodaAvatar(three, avatar, signal, { pants: base.suit, shoes: base.shoe, ...outfit })
      .then((model) => {
        if (signal.aborted || model.standIn) {
          model.dispose();
          return;
        }
        rig = model;
        model.root.visible = false;
        world.add(model.root);
      })
      .catch(() => { /* Keep the visitor visible when a model is unavailable. */ });
  }

  /** `over`: what is laid over the walk (a wave). */
  function draw(pose: ActorPose, over?: AvatarPoseInput) {
    if (!rig) return;
    driveAvatar(rig, pose, over);
    fallback.visible = false;
    rig.root.visible = true;
  }

  return { dress, draw, clear };
}
