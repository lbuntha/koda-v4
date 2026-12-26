import type { Mesh, MeshStandardMaterial, Object3D } from "three";
import { disposeTree } from "../../skills/kit/world3d/avatar/loadAvatar";
import { fitFont, paintedTexture } from "../../skills/kit/world3d/paint";
import { lowMemoryDevice } from "../../skills/kit/world3d/perf";
import { coverImage } from "../reading/covers";
import { goodsPiece, type Goods } from "../shop/goodsPiece";

/** A framed picture with its name above it (hedges and people hide the foot of a low one): what is inside this building. */
export interface Poster {
  name: string;
  colour: string;
  /** A picture by its key, as books have them. */
  picture?: string;
  /** A picture by its address. */
  src?: string;
  /** Something the shop sells, standing out from the poster in its real shape. */
  goods?: Goods;
  /** Only the name, filling the board: the building's own sign. */
  sign?: boolean;
}
/** Where one hangs: its middle on the wall, how wide, and the way it faces (0 = the front). `tall`: its height for each 1 of width. */
export interface PosterSpot { x: number; y: number; z: number; w: number; yaw: number; tall?: number }

/** Every poster has the same shape; only its size differs. */
const TALL = 1.42;
const CANVAS = { w: 320, h: Math.round(320 * TALL), name: 92 } as const;

/** How far goods stand out from their poster. */
const RELIEF = 0.3;

/** On the library: over its outer front windows, the high ones first, then along both sides. Fewer categories leave the windows free. */
export function libraryPosterSpots({ w, h, d }: { w: number; h: number; d: number }): PosterSpot[] {
  const z = d / 2 + 0.2, low = 1.55, high = h / 3 + 2.2;
  const front = [[-5.1, high, 1.8], [5.1, high, 1.8], [-5.1, low, 1.6], [5.1, low, 1.6]].map(([x, y, wide]) => ({ x, y, z, w: wide, yaw: 0 }));
  if (lowMemoryDevice()) return front;
  const sides = [d / 4, -d / 4].flatMap((along) => [-1, 1].map((s) => ({ x: s * (w / 2 + 0.14), y: high, z: along, w: 1.8, yaw: (s * Math.PI) / 2 })));
  return [...front, ...sides];
}

/** On the mall: its name over the door, then the bare upper walls beside it and along both sides. */
export function mallPosterSpots({ w, h, d }: { w: number; h: number; d: number }): PosterSpot[] {
  const wide = 2.4, y = h / 3 + 0.35 + (wide * TALL) / 2;
  const sign: PosterSpot = { x: 0, y: h * 0.47, z: d / 2 + 1.32, w: 5.8, yaw: 0, tall: 0.27 };
  const front = [-4.7, 4.7, -7.5, 7.5].map((x) => ({ x, y, z: d / 2 + 0.1, w: wide, yaw: 0 }));
  if (lowMemoryDevice()) return [sign, ...front];
  const sides = [d / 4, -d / 4].flatMap((along) => [-1, 1].map((s) => ({ x: s * (w / 2 + 0.1), y, z: along, w: wide, yaw: (s * Math.PI) / 2 })));
  return [sign, ...front, ...sides];
}

const loadImage = (src: string) => new Promise<HTMLImageElement>((done, fail) => {
  const img = new Image();
  img.onload = () => done(img);
  img.onerror = fail;
  img.src = src;
});
const artOf = ({ picture, src }: Poster): Promise<HTMLImageElement | null> =>
  (picture ? coverImage(picture) : src ? loadImage(src) : Promise.resolve(null)).catch(() => null);

/** A name in big white letters, filling a board of any shape. */
const paintSign = (three: typeof import("three"), { name, colour }: Poster, tall: number) => paintedTexture(three, 768, Math.round(768 * tall), (pen) => {
  const { width: w, height: h } = pen.canvas;
  pen.fillStyle = colour;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = "#ffffff";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  fitFont(pen, name, Math.round(h * 0.66), 30, w - 60);
  pen.fillText(name, w / 2, h / 2 + 4, w - 60);
});

/** Pictures on a wall, of a building or of a hall. Hang other ones any time; the first ones get the best places. */
export function createWallPosters(three: typeof import("three"), wall: Object3D, spots: readonly PosterSpot[]) {
  const root = new three.Group();
  root.name = "wall-posters";
  wall.add(root);
  let shown = "", turn = 0;

  const clear = () => {
    root.traverse((o) => ((o as Mesh).material as MeshStandardMaterial | undefined)?.map?.dispose());
    disposeTree(root);
    root.clear();
  };
  const paint = ({ name, colour }: Poster, art: HTMLImageElement | null) => paintedTexture(three, CANVAS.w, CANVAS.h, (pen) => {
    const { w, h, name: top } = CANVAS, high = h - top;
    pen.fillStyle = "#ffffff";
    pen.fillRect(0, 0, w, h);
    pen.globalAlpha = 0.18;
    pen.fillStyle = colour;
    pen.fillRect(0, top, w, high);
    pen.globalAlpha = 1;
    if (art) {
      const k = Math.max(w / art.width, high / art.height), cw = w / k, ch = high / k;
      pen.drawImage(art, (art.width - cw) / 2, (art.height - ch) / 2, cw, ch, 0, top, w, high);
    }
    pen.fillStyle = colour;
    pen.fillRect(0, 0, w, top);
    pen.fillStyle = "#ffffff";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    fitFont(pen, name, 54, 22, w - 28);
    pen.fillText(name, w / 2, top / 2 + 3, w - 28);
  });
  const hang = (poster: Poster, spot: PosterSpot, art: HTMLImageElement | null) => {
    const tall = spot.tall ?? TALL, map = poster.sign ? paintSign(three, poster, tall) : paint(poster, art), h = spot.w * tall;
    const one = new three.Group();
    one.position.set(spot.x, spot.y, spot.z);
    one.rotation.y = spot.yaw;
    const frame = new three.Mesh(new three.BoxGeometry(spot.w + 0.2, h + 0.2, 0.12), new three.MeshStandardMaterial({ color: "#ffffff", roughness: 0.8 }));
    const face = new three.Mesh(new three.PlaneGeometry(spot.w, h), new three.MeshStandardMaterial(map ? { map, roughness: 0.9 } : { color: poster.colour }));
    face.position.z = 0.065;
    one.add(frame, face);
    if (poster.goods) {
      const piece = goodsPiece(three, poster.goods, spot.w * 0.86);
      if (poster.goods.kind === "ride") piece.children[0].rotation.y = Math.PI / 2;
      /* Pressed flat, so it lies on the poster and does not stick out into the street. */
      const deep = new three.Box3().setFromObject(piece);
      piece.scale.z = Math.min(1, RELIEF / (deep.max.z - deep.min.z));
      piece.position.set(0, -(h * CANVAS.name) / CANVAS.h / 2, 0.08 - deep.min.z * piece.scale.z);
      one.add(piece);
    }
    root.add(one);
  };

  return {
    root,
    show(posters: readonly Poster[]) {
      const next = posters.slice(0, spots.length), key = JSON.stringify(next);
      if (key === shown) return;
      shown = key;
      const mine = ++turn;
      clear();
      next.forEach((poster, i) => void artOf(poster).then((art) => {
        if (mine === turn) hang(poster, spots[i], art);
      }));
    },
    dispose() {
      turn++;
      clear();
      root.removeFromParent();
    },
  };
}
