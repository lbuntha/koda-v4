import type { Mesh, Object3D } from "three";
import type { PlaceBuilder, PlaceHandle } from "../World3D";
import { createActor } from "../avatar/actor";
import { driveAvatar } from "../avatar/drive";
import { disposeTree } from "../avatar/loadAvatar";
import { buildOutdoor } from "../scenery";
import { springStep } from "../physics";
import { mapStops } from "../journey/phases";
import { buildLandmark, type Landmark } from "./landmarks";

export interface MapStop {
  /** Short name drawn on the stop's sign ("Duck Pond"). */
  label: string;
  /** The stop's colour (never yellow). */
  color: string;
  state: "done" | "current" | "locked";
  /** Best stars, 0–3, for a done stop. */
  stars: number;
  /** A little model that shows what the stop is about. */
  landmark?: Landmark;
  /** One line on what the lesson teaches, shown when the child zooms in. */
  about?: string;
  /** The card's last line: "You are here", "Opens after lesson 2"… */
  note?: string;
}

export interface JourneyMapHandle extends PlaceHandle {
  /** Fly the view to a stop (by index) and show its lesson card. */
  focusStop(index: number): void;
  /** Koda hops from the previous stop to the current one. Resolves on arrival. */
  arrive(): Promise<void>;
}


/**
 * The journey: every stop of the skill on one winding path. Done stops carry
 * their stars, the current one glows, the ones ahead wait in grey. Koda hops
 * along the path from the last stop to this one.
 */
export function buildJourneyMap(stops: readonly MapStop[]): PlaceBuilder<JourneyMapHandle> {
  return ({ three, scene, camera, motion, avatar, view, motions }) => {
    const { Group, CylinderGeometry, BoxGeometry } = three;
    const world = buildOutdoor(three, scene, motions);
    const { root, add } = world;
    const at = mapStops(stops.length);
    const currentIndex = Math.max(0, stops.findIndex((s) => s.state === "current"));

    /* The path: flat stepping tiles between the stops. */
    for (let i = 1; i < at.length; i++) {
      const a = at[i - 1];
      const b = at[i];
      for (let k = 1; k < 4; k++) {
        const t = k / 4;
        const tile = add(root, new CylinderGeometry(0.22, 0.22, 0.04, 10), i <= currentIndex ? "#e4c792" : "#c9c2b0", a.x + (b.x - a.x) * t, 0.02, a.z + (b.z - a.z) * t);
        tile.castShadow = false;
      }
    }

    /* ---------- signposts ---------- */
    const starPath = (ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) => {
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const rr = k % 2 ? r * 0.45 : r;
        const a = -Math.PI / 2 + (k * Math.PI) / 5;
        ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      }
      ctx.closePath();
    };
    /** The sign's face: a big number medallion, the name large and dark, stars or a lock. */
    const signFace = (n: number, stop: MapStop) => {
      const canvas = document.createElement("canvas");
      canvas.width = 768;
      canvas.height = 280;
      const ctx = canvas.getContext("2d")!;
      const locked = stop.state === "locked";
      const color = stop.color;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.roundRect(10, 10, 748, 260, 48);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(140, 140, 100, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 120px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(n), 140, 148);
      ctx.textAlign = "left";
      ctx.fillStyle = locked ? "#6b7280" : "#1e1b4b";
      let size = 84;
      ctx.font = `800 ${size}px system-ui, -apple-system, 'Noto Sans Khmer', sans-serif`;
      while (ctx.measureText(stop.label).width > 470 && size > 48) {
        size -= 4;
        ctx.font = `800 ${size}px system-ui, -apple-system, 'Noto Sans Khmer', sans-serif`;
      }
      const hasRow = stop.state === "done" || locked;
      ctx.fillText(stop.label, 270, hasRow ? 105 : 140);
      if (stop.state === "done") {
        for (let k = 0; k < 3; k++) {
          starPath(ctx, 310 + k * 80, 200, 34);
          if (k < stop.stars) {
            ctx.fillStyle = "#8b5cf6";
            ctx.fill();
          } else {
            ctx.strokeStyle = "#c4b5fd";
            ctx.lineWidth = 7;
            ctx.stroke();
          }
        }
      } else if (locked) {
        ctx.strokeStyle = "#9ca3af";
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.arc(300, 182, 20, Math.PI, 0);
        ctx.stroke();
        ctx.fillStyle = "#9ca3af";
        ctx.beginPath();
        ctx.roundRect(268, 182, 64, 46, 8);
        ctx.fill();
      }
      const texture = new three.CanvasTexture(canvas);
      texture.colorSpace = three.SRGBColorSpace;
      texture.anisotropy = 4;
      return texture;
    };
    /** A wooden post with a thick board in the stop's colour; the board turns to face the camera. */
    const signpost = (n: number, stop: MapStop) => {
      const post = new Group();
      // The post stops under the board, so it never shows through the face.
      add(post, new CylinderGeometry(0.05, 0.06, 0.82, 7), "#8a5d3b", 0, 0.41, 0);
      const board = new Group();
      board.position.y = 1.2;
      add(board, new BoxGeometry(2.0, 0.76, 0.1), stop.color, 0, 0, 0);
      const face = new three.Mesh(new three.PlaneGeometry(1.86, 0.68), new three.MeshBasicMaterial({ map: signFace(n, stop), transparent: true, toneMapped: false }));
      face.position.z = 0.052;
      board.add(face);
      post.add(board);
      return { post, board };
    };
    /** Far stops: only a number coin, so the map stays easy to read. */
    const coin = (n: number, stop: MapStop) => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 128;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = stop.state === "locked" ? "#9ca3af" : stop.color;
      ctx.beginPath();
      ctx.arc(64, 64, 60, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 64px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(n), 64, 68);
      const sprite = new three.Sprite(new three.SpriteMaterial({ map: new three.CanvasTexture(canvas) }));
      sprite.scale.setScalar(0.55);
      sprite.position.y = 0.9;
      return sprite;
    };

    const boards: { board: Object3D; index: number; world: { x: number; z: number } }[] = [];
    let glow: Mesh | undefined;
    const stopNodes = new Map<string, Object3D>();
    stops.forEach((stop, i) => {
      const p = at[i];
      const g = new Group();
      stopNodes.set(`stop-${i}`, g);
      g.position.set(p.x, 0, p.z);
      const locked = stop.state === "locked";
      add(g, new CylinderGeometry(0.62, 0.7, 0.22, 18), locked ? "#b9bcc4" : stop.color, 0, 0.11);
      add(g, new CylinderGeometry(0.42, 0.42, 0.06, 18), locked ? "#d4d6dc" : "#ffffff", 0, 0.25);
      if (stop.state === "current") {
        glow = add(g, new CylinderGeometry(0.95, 0.95, 0.03, 24), stop.color, 0, 0.02);
        (glow.material as import("three").MeshStandardMaterial).transparent = true;
      }
      const side = p.x >= 0 ? 1 : -1;
      if (stop.landmark) {
        const mark = buildLandmark(three, stop.landmark);
        mark.position.set(-side * 1.15, 0, 0.1);
        mark.scale.setScalar(1.15);
        g.add(mark);
      }
      // Koda stands on the current stop, and its name is shown under the map:
      // no sign there, so nothing covers Koda's face. Near stops get a full
      // signpost beside them; far ones only their number.
      if (stop.state !== "current") {
        if (Math.abs(i - currentIndex) <= 3) {
          const { post, board } = signpost(i + 1, stop);
          post.position.set(side * 1.6, 0, 0);
          g.add(post);
          boards.push({ board, index: i, world: { x: p.x + side * 1.6, z: p.z } });
        } else g.add(coin(i + 1, stop));
      }
      root.add(g);
    });
    /* A soft halo that breathes under the current stop. */
    if (glow) {
      (glow.material as import("three").MeshStandardMaterial).opacity = 0.55;
      motions.add(glow, { motion: "pulse", amount: 0.08, speed: 3 }, { phase: 0 });
      motions.add(glow, { motion: "twinkle", amount: 0.73, speed: 3 });
    }

    /* ---------- the lesson card (zoomed in) ---------- */
    const card = (() => {
      const canvas = document.createElement("canvas");
      canvas.width = 900;
      canvas.height = 560;
      const texture = new three.CanvasTexture(canvas);
      texture.colorSpace = three.SRGBColorSpace;
      texture.anisotropy = 4;
      const group = new Group();
      const slabMat = new three.MeshBasicMaterial({ color: "#8b5cf6", depthTest: false });
      const slab = new three.Mesh(new BoxGeometry(2.5, 1.56, 0.12), slabMat);
      group.add(slab);
      const face = new three.Mesh(new three.PlaneGeometry(2.38, 1.48), new three.MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false, depthTest: false }));
      face.position.z = 0.062;
      // Drawn last and over everything: a sign or tree is never in front of the card.
      slab.renderOrder = 30;
      face.renderOrder = 31;
      group.add(face);
      group.visible = false;
      root.add(group);
      let shown = -1;
      let pop = { x: 0, v: 0 };
      const draw = (i: number) => {
        const stop = stops[i];
        const ctx = canvas.getContext("2d")!;
        const W = canvas.width;
        const H = canvas.height;
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.roundRect(8, 8, W - 16, H - 16, 54);
        ctx.fill();
        ctx.fillStyle = stop.color;
        ctx.beginPath();
        ctx.roundRect(8, 8, W - 16, 170, [54, 54, 0, 0]);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.font = "900 64px system-ui, -apple-system, sans-serif";
        ctx.textBaseline = "middle";
        ctx.textAlign = "left";
        ctx.beginPath();
        ctx.arc(110, 93, 58, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,255,255,0.25)";
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.fillText(String(i + 1), 110, 97);
        ctx.textAlign = "left";
        let size = 70;
        const nameFont = () => `800 ${size}px system-ui, -apple-system, 'Noto Sans Khmer', sans-serif`;
        ctx.font = nameFont();
        while (ctx.measureText(stop.label).width > W - 240 && size > 44) {
          size -= 4;
          ctx.font = nameFont();
        }
        ctx.fillText(stop.label, 195, 97);
        ctx.fillStyle = "#1e293b";
        ctx.font = "600 46px system-ui, -apple-system, 'Noto Sans Khmer', sans-serif";
        const words = (stop.about ?? "").split(/\s+/);
        let line = "";
        let y = 240;
        for (const w of words) {
          const next = line ? `${line} ${w}` : w;
          if (ctx.measureText(next).width > W - 120 && line) {
            ctx.fillText(line, 60, y);
            y += 58;
            line = w;
          } else line = next;
        }
        if (line) ctx.fillText(line, 60, y);
        const footY = H - 80;
        if (stop.state === "done") {
          for (let k = 0; k < 3; k++) {
            starPath(ctx, 95 + k * 82, footY, 34);
            if (k < stop.stars) {
              ctx.fillStyle = "#8b5cf6";
              ctx.fill();
            } else {
              ctx.strokeStyle = "#c4b5fd";
              ctx.lineWidth = 7;
              ctx.stroke();
            }
          }
        }
        if (stop.note) {
          ctx.fillStyle = stop.state === "locked" ? "#6b7280" : "#6d28d9";
          ctx.font = "700 42px system-ui, -apple-system, 'Noto Sans Khmer', sans-serif";
          ctx.fillText(stop.note, stop.state === "done" ? 345 : 60, footY);
        }
        texture.needsUpdate = true;
        slabMat.color.set(stop.state === "locked" ? "#9ca3af" : stop.color);
      };
      return {
        show(i: number) {
          if (i === shown) return;
          // The card stands in for the stop's own sign while it shows.
          for (const b of boards) b.board.parent!.visible = b.index !== i;
          shown = i;
          if (i < 0) return;
          draw(i);
          const p = at[i];
          group.position.set(p.x, 1.85, p.z);
          group.visible = true;
          pop = motion ? { x: 0, v: 8 } : { x: 1, v: 0 };
        },
        update(dt: number) {
          pop = motion ? springStep(pop, shown >= 0 ? 1 : 0, dt, 220, 14) : { x: shown >= 0 ? 1 : 0, v: 0 };
          group.visible = pop.x > 0.02;
          group.scale.setScalar(Math.max(0.001, pop.x));
          group.rotation.y = Math.atan2(camera.position.x - group.position.x, camera.position.z - group.position.z);
        },
      };
    })();

    const from = at[Math.max(0, currentIndex - 1)];
    const to = at[currentIndex];
    const STAND = 0.28;
    root.add(avatar.root);
    /* Koda's standard moves: three hops along the path, then face the child and wave. */
    const koda = createActor({ x: from.x, y: STAND, z: from.z }, 0);

    camera.position.set(to.x + 1.2, 5.4, to.z + 6.4);
    camera.lookAt(to.x, 0, to.z - 2.4);
    camera.fov = 46;
    camera.updateProjectionMatrix();

    let clock = 0;
    let arrived = currentIndex === 0 || !motion;
    if (arrived) koda.place({ x: to.x, y: STAND, z: to.z }, 0);

    const handle: JourneyMapHandle = {
      pickables: () => stopNodes,
      orbit: {
        target: { x: to.x, y: 0, z: to.z - 2.4 },
        yawLimit: 0.7,
        minPitch: 0.35,
        maxPitch: 1.1,
        zoom: { min: 0.75, max: 3.2 },
        bounds: { minX: -4, maxX: 4, minZ: at[at.length - 1].z - 1, maxZ: at[0].z + 1 },
      },
      focusStop(index) {
        const p = at[Math.max(0, Math.min(at.length - 1, index))];
        // Aim between the stop and its card, so both are in view.
        view.flyTo({ x: p.x, y: 1.3, z: p.z }, 1.9);
      },
      onView({ zoom, target }) {
        // Zoomed in: the stop nearest the middle of the view shows its lesson card.
        if (zoom < 1.7) return card.show(-1);
        let best = 0;
        at.forEach((p, i) => {
          if (Math.hypot(p.x - target.x, p.z - target.z) < Math.hypot(at[best].x - target.x, at[best].z - target.z)) best = i;
        });
        card.show(Math.hypot(at[best].x - target.x, at[best].z - target.z) < 2.6 ? best : -1);
      },
      async arrive() {
        if (!arrived) {
          for (let step = 1; step <= 3; step++) {
            await koda.hopTo({ x: from.x + ((to.x - from.x) * step) / 3, y: STAND, z: from.z + ((to.z - from.z) * step) / 3 }, 0.45);
          }
          arrived = true;
        }
        await koda.face(0);
        if (motion) void koda.waveHello();
      },
      update(dt) {
        clock += dt;
        world.update(dt, clock);
        driveAvatar(avatar, koda.step(dt));
        card.update(dt);
        for (const b of boards) b.board.rotation.y = Math.atan2(camera.position.x - b.world.x, camera.position.z - b.world.z);
      },
      dispose() {
        root.remove(avatar.root);
        scene.remove(root);
        scene.fog = null;
        disposeTree(root);
      },
    };
    return handle;
  };
}
