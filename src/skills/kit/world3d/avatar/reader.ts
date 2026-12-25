import type { Object3D } from "three";
import type { KodaAvatarId } from "../../../../lib/kodaAvatarIds";
import type { Outfit } from "../../../../lib/wardrobe";
import { bake } from "../bake";
import type { RoomKit } from "../house/roomKit";
import { buildOpenBook } from "../props/readingNook";
import { handsOf, readingHold } from "./bookHands";
import { AVATAR_CLOTHES } from "./clothes";
import { HELLO_SECONDS, helloAt, turnTo, withWave } from "./hello";
import { loadKodaAvatar, type KodaAvatarHandle } from "./loadAvatar";

/** How far a seated Koda's feet are below the seat (as in the actor). */
const SIT_HIP = 0.44;
/** Seconds between looks up from the page, and how long one lasts. */
const LOOK_EVERY = 17;
const LOOK_SECONDS = 2.4;

export interface Reader {
  root: Object3D;
  /** Look up from the page for a moment (tapped). */
  lookUp(): void;
  /** Someone they know is there, `toward` them (radians from where they face): a hop of surprise and a wave back. */
  hello(toward: number): void;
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
  const load = (until: AbortSignal) => loadKodaAvatar(three, avatar, until, { pants: base.suit, shoes: base.shoe, ...outfit });
  const model = await load(signal);
  const face = model.root.getObjectByName("Head");
  if (signal.aborted || model.standIn || !face) {
    model.dispose();
    return null;
  }
  const hands = handsOf(three, model.root);
  const hold = readingHold(hands, 1);
  model.setPose({ sit: standing ? 0 : 1, ...(book ? { arms: hold.arms } : {}) });
  const seatY = model.root.position.y;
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
  const still = new three.Group();
  still.add(bake(holder), neck);
  body.add(still);
  /* kit.group() hangs a new piece on the room: the book moves into the paws. */
  let pages: Object3D | null = null;
  if (book) {
    const size = (hold.span - 0.04) / 1.96;
    pages = bake(buildOpenBook(kit, { cover: book, size }).root);
    pages.position.set(...hold.at);
    pages.position.y += seatY;
    pages.rotation.set(hold.tilt, 0, 0);
    body.add(pages);
  }

  /* Waving takes a body that moves: loaded for the hello only, and gone after it. */
  const gone = new AbortController();
  let live: KodaAvatarHandle | null = null;
  let greeting: { t: number; toward: number } | null = null;
  const settle = () => {
    greeting = null;
    live?.root.removeFromParent();
    live?.dispose();
    live = null;
    still.visible = true;
    body.rotation.y = 0;
    holdBook(1);
  };
  /** The book: 1 = up to read, 0 = on the lap. */
  const holdBook = (up: number) => {
    if (!pages) return;
    const now = readingHold(hands, up);
    pages.position.set(...now.at);
    pages.position.y += seatY;
    pages.rotation.set(now.tilt, 0, 0);
  };
  const greet = (dt: number) => {
    if (!greeting || !live) return;
    greeting.t += dt;
    if (greeting.t >= HELLO_SECONDS) return settle();
    const hi = helloAt(greeting.t, greeting.toward);
    const turn = turnTo(greeting.toward, !standing);
    const up = 1 - hi.by;
    holdBook(up);
    const arms = book ? readingHold(hands, up).arms : null;
    if (standing) body.rotation.y = turn.body * hi.by;
    live.setPose({
      sit: standing ? 0 : 1,
      arms: arms ? withWave(arms, hi) : hi.arms,
      armsBy: arms ? 1 : hi.armsBy,
      delight: hi.delight,
      talk: hi.talk,
      jump: standing ? hi.hop : 0,
      headTurn: turn.head * hi.by,
    });
  };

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
    hello(toward) {
      up = LOOK_SECONDS;
      if (!motion || greeting) return;
      const mine = (greeting = { t: 0, toward });
      void load(gone.signal).catch(() => null).then((body3d) => {
        if (!body3d) return void (greeting = null);
        if (gone.signal.aborted || greeting !== mine || body3d.standIn) {
          body3d.dispose();
          if (greeting === mine) greeting = null;
          return;
        }
        live = body3d;
        greet(0);
        body.add(live.root);
        still.visible = false;
      });
    },
    update(dt) {
      greet(dt);
      const before = Math.floor(clock / LOOK_EVERY);
      clock += dt;
      if (motion && Math.floor(clock / LOOK_EVERY) !== before) up = LOOK_SECONDS;
      if (up > 0) up = Math.max(0, up - dt);
      else if (!motion) return;
      draw();
    },
    dispose() {
      gone.abort();
      settle();
      root.removeFromParent();
      root.traverse((node) => {
        const mesh = node as import("three").Mesh;
        mesh.geometry?.dispose();
        (mesh.material as import("three").Material | undefined)?.dispose();
      });
    },
  };
}
