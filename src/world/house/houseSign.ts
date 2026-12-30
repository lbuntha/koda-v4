import type { Mesh, MeshBasicMaterial, Object3D } from "three";
import { disposeTree } from "../../skills/kit/world3d/avatar/loadAvatar";
import type { RoomKit } from "../../skills/kit/world3d/house/roomKit";
import { coverImage } from "../reading/covers";
import type { MotionRecipe } from "../../skills/kit/world3d/motion/recipes";
import { signSpot } from "./shell";

/** Today's plan, as the screen shows it: pictures and ticks first, for a child who cannot read yet. */
export interface PlanScreen {
  /** Whose plan and which day: a step done since this screen was last drawn sparkles. */
  key: string;
  title: string;
  /** The next step's picture (an art id, a photo or a file), or none. */
  picture?: string;
  /** One per step, in order: is it done? */
  steps: readonly boolean[];
  /** The step the picture is for, or -1 with every step done. */
  next: number;
  /** "2/6". */
  count: string;
  /** Said when every step is done: well done, and all the lessons so far. */
  finished?: { cheer: string; total?: string };
}

/** What the screen by the path shows. */
export interface HouseSign {
  /** Plain words: small, big, small. */
  lines: readonly [string, string, string];
  /** The lessons by subject instead: a title, and a picture with a number for each (the first MOST are drawn). */
  lessons?: { title: string; subjects: readonly { picture: string; count: string }[] };
  /** Today's plan instead of either: what to do next comes before what was done. */
  plan?: PlanScreen;
  /** Folded away: only a small round plate with this on it. */
  folded?: string;
}

/** So many subjects fit and still read on a phone; the rest are in the list a tap opens. */
export const MOST = 3;
const FRAME = "#2e2750";
const POST = "#8b84a8";
const INK = "#574d7d";
const VIOLET = "#6d28d9";
const GREEN = "#059669";
const PARTY = ["#ec4899", "#0ea5e9", "#7c3aed", "#10b981"] as const;
/** The frame, and the lit face inside it. */
const BOARD = { w: 2.1, h: 1.36, y: 1.4, deep: 0.08, round: 0.12 } as const;
const FACE = { w: 1.98, h: 1.2375, z: 0.052 } as const;
const PLATE = { r: 0.3, y: 0.95 } as const;
/** What is drawn is laid out on this; `SHARP` times as many dots are painted. */
const CANVAS = { w: 640, h: 400 } as const;
const SHARP = 1.5;
/** The hide button in the board's corner, on the canvas. */
const HIDE = { x: 580, y: 60, r: 46 } as const;

/** Where a step's dot is, on the canvas: one row, closer together when there are many. */
const stepDot = (i: number, of: number) => {
  const gap = Math.min(74, 590 / of);
  return { x: CANVAS.w / 2 + (i - (of - 1) / 2) * gap, y: 354, r: Math.min(27, gap * 0.38) };
};

/** The steps each plan had done when a screen last showed it, so a new tick can sparkle. */
const seen = new Map<string, readonly boolean[]>();

/**
 * The screen in front of the house: today's plan, and before there is one, what
 * the child did to build the house. It shows pictures and never plays videos.
 * Tap it to go on ("sign"); the eye in its corner folds it ("sign:hide") to a
 * small plate, and a tap on that brings it back ("sign" again). Its face needs
 * no light, so it glows at night.
 */
export function createHouseSign(kit: RoomKit) {
  const M = kit.three;
  const root = new M.Group();
  const targets = new Map<string, Object3D>();
  const moving: Object3D[] = [];
  let drawn = "";

  const clear = () => {
    for (const o of moving.splice(0)) kit.motions.remove(o);
    root.traverse((o) => ((o as Mesh).material as MeshBasicMaterial | undefined)?.map?.dispose());
    disposeTree(root);
    root.clear();
    targets.clear();
  };
  /** A flat picture painted by `paint`, or null where there is no canvas to paint on. */
  const painted = (w: number, h: number, paint: (pen: CanvasRenderingContext2D, again: () => void) => void) => {
    const canvas = document.createElement("canvas");
    canvas.width = w * SHARP;
    canvas.height = h * SHARP;
    const pen = canvas.getContext?.("2d");
    if (!pen) return null;
    const map = new M.CanvasTexture(canvas);
    map.colorSpace = M.SRGBColorSpace;
    pen.scale(SHARP, SHARP);
    pen.textAlign = "center";
    paint(pen, () => (map.needsUpdate = true));
    return new M.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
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
    kit.add(root, new M.CylinderGeometry(0.04, 0.05, PLATE.y, 10), POST, 0, PLATE.y / 2, 0);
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

  /** A rounded slab, its front at z = 0. */
  const slab = (w: number, h: number, r: number, deep: number) => {
    const [x, y] = [w / 2, h / 2];
    const shape = new M.Shape();
    shape.moveTo(-x + r, -y);
    shape.lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r);
    shape.lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y);
    shape.lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r);
    shape.lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y);
    return new M.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: false, curveSegments: 6 });
  };
  const roundBox = (pen: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
    pen.beginPath();
    pen.moveTo(x + r, y);
    pen.arcTo(x + w, y, x + w, y + h, r);
    pen.arcTo(x + w, y + h, x, y + h, r);
    pen.arcTo(x, y + h, x, y, r);
    pen.arcTo(x, y, x + w, y, r);
    pen.closePath();
  };
  const disc = (pen: CanvasRenderingContext2D, x: number, y: number, r: number, colour: string) => {
    pen.fillStyle = colour;
    pen.beginPath();
    pen.arc(x, y, r, 0, Math.PI * 2);
    pen.fill();
  };
  const star = (pen: CanvasRenderingContext2D, x: number, y: number, r: number, colour: string, points = 5, inner = 0.5) => {
    pen.fillStyle = colour;
    pen.strokeStyle = colour;
    pen.lineWidth = r * 0.16;
    pen.lineJoin = "round";
    pen.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const [a, d] = [(i * Math.PI) / points - Math.PI / 2, i % 2 ? r * inner : r];
      pen.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    pen.closePath();
    pen.fill();
    pen.stroke();
  };
  /** A piece of the picture that moves by itself, laid over the face at canvas place (x, y). */
  const over = (on: Object3D, x: number, y: number, w: number, h: number, recipe: MotionRecipe, paint: (pen: CanvasRenderingContext2D, again: () => void) => void) => {
    const look = painted(w, h, paint);
    if (!look) return;
    const k = FACE.w / CANVAS.w;
    const piece = new M.Mesh(new M.PlaneGeometry(w * k, h * k), look);
    piece.position.set((x - CANVAS.w / 2) * k, BOARD.y + (CANVAS.h / 2 - y) * k, FACE.z + 0.012);
    /* See-through edges: always painted after the face behind them. */
    piece.renderOrder = 2;
    on.add(piece);
    kit.motions.add(piece, recipe);
    moving.push(piece);
  };

  /** One dot a step: a tick when done, a ring for the next, pale for later. */
  const paintSteps = (pen: CanvasRenderingContext2D, { steps, next }: PlanScreen) => {
    steps.forEach((done, i) => {
      const { x, y, r } = stepDot(i, steps.length);
      disc(pen, x, y, r, done ? GREEN : i === next ? VIOLET : "#ddd6fe");
      if (!done) return disc(pen, x, y, r - 5, i === next ? "#ede9fe" : "#ffffff");
      pen.strokeStyle = "#ffffff";
      pen.lineWidth = r * 0.28;
      pen.lineCap = pen.lineJoin = "round";
      pen.beginPath();
      pen.moveTo(x - r * 0.42, y + r * 0.04);
      pen.lineTo(x - r * 0.1, y + r * 0.36);
      pen.lineTo(x + r * 0.46, y - r * 0.32);
      pen.stroke();
    });
  };
  const paintPlan = (pen: CanvasRenderingContext2D, plan: PlanScreen) => {
    write(pen, plan.title, 280, 74, 48, INK, 460);
    paintSteps(pen, plan);
    if (!plan.finished) return write(pen, plan.count, 498, 306, 62, VIOLET, 200);
    write(pen, plan.finished.cheer, 320, 270, 44, VIOLET, 590);
    if (plan.finished.total) write(pen, plan.finished.total, 320, 314, 32, INK, 590);
    PARTY.forEach((colour, i) => {
      star(pen, 90 + i * 34, 140 + (i % 2) * 46, 13, colour);
      star(pen, 550 - i * 34, 140 + (i % 2) * 46, 13, colour);
    });
  };
  /** What moves on the plan: the next picture floats, Play breathes, a new tick sparkles. */
  const movePlan = (on: Object3D, plan: PlanScreen, still: () => boolean) => {
    if (plan.finished) {
      over(on, 320, 168, 150, 150, { motion: "pulse", amount: 0.07, speed: 0.8 }, (pen) => star(pen, 75, 78, 56, VIOLET));
    } else {
      const [w, h] = [340, 210];
      over(on, 204, 208, w, h, { motion: "bob", amount: 0.014, speed: 0.6 }, (pen, again) => {
        roundBox(pen, 0, 0, w, h, 26);
        pen.fillStyle = "#ede9fe";
        pen.fill();
        if (!plan.picture) return star(pen, w / 2, h / 2, 60, VIOLET);
        void coverImage(plan.picture).then((art) => {
          if (!art || !still()) return;
          /* A wide picture fills the frame, a small drawing sits in it whole. */
          const wide = art.width / art.height > 1.3;
          const k = (wide ? Math.max : Math.min)((wide ? w : w - 50) / art.width, (wide ? h : h - 40) / art.height);
          pen.save();
          roundBox(pen, 0, 0, w, h, 26);
          pen.clip();
          pen.drawImage(art, (w - art.width * k) / 2, (h - art.height * k) / 2, art.width * k, art.height * k);
          pen.restore();
          again();
        }).catch(() => { /* Play and the dots still say it. */ });
      });
      over(on, 498, 176, 150, 150, { motion: "pulse", amount: 0.06, speed: 0.8 }, (pen) => {
        disc(pen, 75, 75, 66, VIOLET);
        pen.fillStyle = pen.strokeStyle = "#ffffff";
        pen.lineWidth = 10;
        pen.lineJoin = "round";
        pen.beginPath();
        pen.moveTo(60, 48);
        pen.lineTo(102, 75);
        pen.lineTo(60, 102);
        pen.closePath();
        pen.fill();
        pen.stroke();
      });
    }
    const before = seen.get(plan.key);
    seen.set(plan.key, plan.steps);
    plan.steps.forEach((done, i) => {
      if (!before || !done || before[i]) return;
      const { x, y, r } = stepDot(i, plan.steps.length);
      over(on, x + r * 0.8, y - r * 0.8, 44, 44, { motion: "pulse", amount: 0.35, speed: 1.2 }, (pen) => star(pen, 22, 22, 17, PARTY[0], 4, 0.35));
    });
  };

  const drawBoard = ({ lines, lessons, plan }: HouseSign, still: () => boolean) => {
    const stand = new M.Group();
    root.add(stand);
    kit.add(stand, new M.CylinderGeometry(0.34, 0.38, 0.06, 28), FRAME, 0, 0.03, -0.06);
    kit.add(stand, new M.CylinderGeometry(0.055, 0.065, BOARD.y, 14), POST, 0, BOARD.y / 2, -0.06);
    kit.add(stand, slab(BOARD.w, BOARD.h, BOARD.round, BOARD.deep), FRAME, 0, BOARD.y, -BOARD.deep / 2, { rough: 0.4 });
    targets.set("sign", stand);
    const face = painted(CANVAS.w, CANVAS.h, (pen, again) => {
      roundBox(pen, 0, 0, CANVAS.w, CANVAS.h, 24);
      pen.fillStyle = "#faf8ff";
      pen.fill();
      if (plan) {
        paintHide(pen);
        return paintPlan(pen, plan);
      }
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
      const front = new M.Mesh(new M.PlaneGeometry(FACE.w, FACE.h), face);
      front.position.set(0, BOARD.y, FACE.z);
      front.renderOrder = 1;
      stand.add(front);
    }
    if (plan) movePlan(stand, plan, still);
    if (!lessons && !plan) return;
    /* A bigger mark than the eye drawn on it: small fingers. */
    const hide = new M.Mesh(new M.BoxGeometry(0.42, 0.42, 0.1), new M.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    hide.position.set((HIDE.x / CANVAS.w - 0.5) * FACE.w, BOARD.y + (0.5 - HIDE.y / CANVAS.h) * FACE.h, 0.12);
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
