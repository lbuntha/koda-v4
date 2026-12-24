import type { Object3D } from "three";
import type { KodaAvatarId } from "../../../../lib/kodaAvatarIds";
import type { Outfit } from "../../../../lib/wardrobe";
import { bake } from "../bake";
import type { RoomKit } from "../house/roomKit";
import { buildOpenBook } from "../props/readingNook";
import { handsOf, readingHold } from "./bookHands";
import { AVATAR_CLOTHES } from "./clothes";
import { loadKodaAvatar } from "./loadAvatar";

/** How far a seated Koda's feet are below the seat (as in the actor). */
const SIT_HIP = 0.44;
/** Seconds between looks up from the page, and how long one lasts. */
const LOOK_EVERY = 17;
const LOOK_SECONDS = 2.4;

export interface Reader {
  root: Object3D;
  /** Look up from the page for a moment (tapped). */
  lookUp(): void;
  update(dt: number): void;
  dispose(): void;
}

export interface ReaderLook {
  avatar: KodaAvatarId;
  outfit?: Outfit;
  /** The cover's colour; null: nothing in the paws, looking round (someone in a shop). */
  book?: string | null;
  /** Standing (behind a desk, by a shelf) instead of sitting. */
  standing?: boolean;
}

/**
 * Someone quietly reading, for a room with company: posed once and drawn as
 * three shapes (body, head, book), so a hall full of readers costs a phone
 * about as much as one Koda. The head follows the lines, looks up now and then;
 * the body breathes. Null when the model could not be loaded: an empty seat.
 */
export async function createReader(kit: RoomKit, { avatar, outfit, book = "#7c3aed", standing = false }: ReaderLook, signal: AbortSignal, seed = 0): Promise<Reader | null> {
  const { three, motion } = kit;
  const base = AVATAR_CLOTHES[avatar];
  const model = await loadKodaAvatar(three, avatar, signal, { pants: base.suit, shoes: base.shoe, ...outfit });
  const face = model.root.getObjectByName("Head");
  if (signal.aborted || model.standIn || !face) {
    model.dispose();
    return null;
  }
  const hold = readingHold(handsOf(three, model.root), 1);
  model.setPose({ sit: standing ? 0 : 1, ...(book ? { arms: hold.arms } : {}) });
  /* The pose moves the model's own root: bake from a holder, so that is kept. */
  const holder = new three.Group();
  holder.add(model.root);
  holder.updateMatrixWorld(true);
  const root = new three.Group();
  const lift = standing ? 0 : -SIT_HIP;
  const body = new three.Group();
  body.position.y = lift;
  root.add(body);
  const neck = new three.Group();
  face.matrixWorld.decompose(neck.position, neck.quaternion, neck.scale);
  neck.rotation.order = "YXZ";
  const tilt = neck.rotation.x;
  neck.add(bake(face));
  body.add(bake(holder), neck);
  /* kit.group() hangs a new piece on the room: the book moves into the paws. */
  if (book) {
    const size = (hold.span - 0.04) / 1.96;
    const pages = bake(buildOpenBook(kit, { cover: book, size }).root);
    pages.position.set(...hold.at);
    pages.position.y += model.root.position.y;
    pages.rotation.set(hold.tilt, 0, 0);
    body.add(pages);
  }

  let clock = seed * 3.7;
  let up = 0;
  const draw = () => {
    const k = up > 0 ? Math.sin(Math.min(1, (LOOK_SECONDS - up) / 0.5, up / 0.5) * (Math.PI / 2)) : 0;
    /* Without a book: a slow look along the shelves, and straight at whoever tapped. */
    if (!book) neck.rotation.set(tilt + 0.05, motion ? (1 - k) * 0.42 * Math.sin(clock * 0.45) : 0, 0);
    else neck.rotation.set(tilt + 0.34 * (1 - k), motion ? (1 - k) * 0.08 * Math.sin(clock * 1.2) : 0, 0);
    if (motion) body.scale.y = 1 + 0.006 * Math.sin(clock * 1.6);
  };
  draw();
  return {
    root,
    lookUp() {
      up = LOOK_SECONDS;
    },
    update(dt) {
      const before = Math.floor(clock / LOOK_EVERY);
      clock += dt;
      if (motion && Math.floor(clock / LOOK_EVERY) !== before) up = LOOK_SECONDS;
      if (up > 0) up = Math.max(0, up - dt);
      else if (!motion) return;
      draw();
    },
    dispose() {
      root.removeFromParent();
      root.traverse((node) => {
        const mesh = node as import("three").Mesh;
        mesh.geometry?.dispose();
        (mesh.material as import("three").Material | undefined)?.dispose();
      });
    },
  };
}
