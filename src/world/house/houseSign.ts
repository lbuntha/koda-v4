import type { Mesh, MeshBasicMaterial, Object3D } from "three";
import { disposeTree } from "../../skills/kit/world3d/avatar/loadAvatar";
import type { RoomKit } from "../../skills/kit/world3d/house/roomKit";
import { coverImage } from "../reading/covers";
import { signSpot } from "./shell";

/** What stands on the board by the path. */
export interface HouseSign {
  /** Plain words: small, big, small. */
  lines: readonly [string, string, string];
  /** The lessons by subject instead: a title, and a picture with a number for each (the first MOST are drawn). */
  lessons?: { title: string; subjects: readonly { picture: string; count: string }[] };
  /** Folded away: only a small round plate with this on it. */
  folded?: string;
}

/** So many subjects fit and still read on a phone; the rest are in the list a tap opens. */
export const MOST = 3;
const WOOD = "#7a5238";
const INK = "#574d7d";
const VIOLET = "#6d28d9";
const BOARD = { w: 1.9, h: 1.2, y: 1.28 } as const;
const PLATE = { r: 0.3, y: 0.95 } as const;
const CANVAS = { w: 640, h: 400 } as const;
/** The hide button in the board's corner, on the canvas. */
const HIDE = { x: 580, y: 60, r: 46 } as const;

/**
 * The board in front of the house: what the child did to build it. Tap it for
 * the list ("sign"); the eye in its corner folds it ("sign:hide") to a small
 * plate, and a tap on that brings it back ("sign" again).
 */
export function createHouseSign(kit: RoomKit) {
  const M = kit.three;
  const root = new M.Group();
  const targets = new Map<string, Object3D>();
  let drawn = "";

  const clear = () => {
    root.traverse((o) => ((o as Mesh).material as MeshBasicMaterial | undefined)?.map?.dispose());
    disposeTree(root);
    root.clear();
    targets.clear();
  };
  /** A flat picture painted by `paint`, or null where there is no canvas to paint on. */
  const painted = (w: number, h: number, paint: (pen: CanvasRenderingContext2D, again: () => void) => void) => {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const pen = canvas.getContext?.("2d");
    if (!pen) return null;
    const map = new M.CanvasTexture(canvas);
    map.colorSpace = M.SRGBColorSpace;
    pen.textAlign = "center";
    paint(pen, () => (map.needsUpdate = true));
    return new M.MeshBasicMaterial({ map });
  };
  const family = () => getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";
  /** One line of words, made smaller until it fits. */
  const write = (pen: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, colour: string, width: number) => {
    pen.fillStyle = colour;
    let px = size;
    do pen.font = `800 ${px}px ${family()}`;
    while (pen.measureText(text).width > width && (px -= 3) > 14);
    pen.fillText(text, x, y);
  };
  const paintHide = (pen: CanvasRenderingContext2D) => {
    pen.fillStyle = "#ede9fe";
    pen.beginPath();
    pen.arc(HIDE.x, HIDE.y, HIDE.r, 0, Math.PI * 2);
    pen.fill();
    pen.strokeStyle = VIOLET;
    pen.lineWidth = 6;
    pen.lineCap = "round";
    pen.beginPath();
    pen.ellipse(HIDE.x, HIDE.y, 27, 17, 0, 0, Math.PI * 2);
    pen.moveTo(HIDE.x - 24, HIDE.y + 24);
    pen.lineTo(HIDE.x + 24, HIDE.y - 24);
    pen.stroke();
  };

  const drawPlate = (text: string) => {
    kit.add(root, new M.CylinderGeometry(0.04, 0.05, PLATE.y, 10), WOOD, 0, PLATE.y / 2, 0);
    const plate = kit.add(root, new M.CylinderGeometry(PLATE.r, PLATE.r, 0.07, 32), VIOLET, 0, PLATE.y, 0.02);
    plate.rotation.x = Math.PI / 2;
    const face = painted(128, 128, (pen) => {
      pen.fillStyle = "#ffffff";
      pen.fillRect(0, 0, 128, 128);
      write(pen, text, 64, 84, 60, VIOLET, 96);
    });
    if (face) {
      const front = new M.Mesh(new M.CircleGeometry(PLATE.r - 0.045, 32), face);
      front.position.set(0, PLATE.y, 0.06);
      root.add(front);
    }
    targets.set("sign", root);
  };

  const drawBoard = ({ lines, lessons }: HouseSign, still: () => boolean) => {
    const wood = new M.Group();
    root.add(wood);
    for (const x of [-0.6, 0.6]) kit.add(wood, new M.BoxGeometry(0.1, BOARD.y, 0.1), WOOD, x, BOARD.y / 2, -0.1);
    kit.add(wood, new M.BoxGeometry(BOARD.w, BOARD.h, 0.08), WOOD, 0, BOARD.y, 0);
    targets.set("sign", wood);
    const face = painted(CANVAS.w, CANVAS.h, (pen, again) => {
      pen.fillStyle = "#fffaf5";
      pen.fillRect(0, 0, CANVAS.w, CANVAS.h);
      if (!lessons) {
        write(pen, lines[0], 320, 105, 58, INK, 590);
        write(pen, lines[1], 320, 255, 140, VIOLET, 590);
        write(pen, lines[2], 320, 345, 58, INK, 590);
        return;
      }
      write(pen, lessons.title, 280, 76, 58, INK, 470);
      paintHide(pen);
      const shown = lessons.subjects.slice(0, MOST);
      const column = CANVAS.w / shown.length;
      shown.forEach(({ picture, count }, i) => {
        const x = column * (i + 0.5);
        write(pen, count, x, 368, 104, VIOLET, column - 24);
        void coverImage(picture).then((art) => {
          if (!art || !still()) return;
          const k = Math.min(150 / art.width, 150 / art.height);
          pen.drawImage(art, x - (art.width * k) / 2, 190 - (art.height * k) / 2, art.width * k, art.height * k);
          again();
        }).catch(() => { /* The number stands alone. */ });
      });
    });
    if (face) {
      const front = new M.Mesh(new M.PlaneGeometry(BOARD.w - 0.14, BOARD.h - 0.1), face);
      front.position.set(0, BOARD.y, 0.05);
      wood.add(front);
    }
    if (!lessons) return;
    /* A bigger mark than the eye drawn on it: small fingers. */
    const hide = new M.Mesh(new M.BoxGeometry(0.42, 0.42, 0.1), new M.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    hide.position.set((HIDE.x / CANVAS.w - 0.5) * BOARD.w, BOARD.y + (0.5 - HIDE.y / CANVAS.h) * BOARD.h, 0.1);
    root.add(hide);
    targets.set("sign:hide", hide);
  };

  return {
    root,
    /** What can be tapped, by id. */
    targets: targets as ReadonlyMap<string, Object3D>,
    show(sign: HouseSign, rooms: number) {
      const spot = signSpot(rooms);
      root.position.set(spot.x, 0, spot.z);
      root.scale.setScalar(spot.size);
      const next = JSON.stringify(sign);
      if (next === drawn) return;
      drawn = next;
      clear();
      if (sign.folded !== undefined) drawPlate(sign.folded);
      else drawBoard(sign, () => drawn === next);
    },
    dispose() {
      drawn = "";
      clear();
    },
  };
}
