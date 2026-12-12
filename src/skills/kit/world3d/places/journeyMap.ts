import type { Mesh, Object3D } from "three";
import type { PlaceBuilder, PlaceHandle } from "../World3D";
import { createActor } from "../avatar/actor";
import { driveAvatar } from "../avatar/drive";
import { disposeTree } from "../avatar/loadAvatar";
import { buildOutdoor } from "../scenery";
import { mapStops } from "../journey";

export interface MapStop {
  /** Short name drawn on the stop's sign ("Duck Pond"). */
  label: string;
  /** The stop's colour (never yellow). */
  color: string;
  state: "done" | "current" | "locked";
  /** Best stars, 0–3, for a done stop. */
  stars: number;
}

export interface JourneyMapHandle extends PlaceHandle {
  /** Koda hops from the previous stop to the current one. Resolves on arrival. */
  arrive(): Promise<void>;
}


/**
 * The journey: every stop of the skill on one winding path. Done stops carry
 * their stars, the current one glows, the ones ahead wait in grey. Koda hops
 * along the path from the last stop to this one.
 */
export function buildJourneyMap(stops: readonly MapStop[]): PlaceBuilder<JourneyMapHandle> {
  return ({ three, scene, camera, motion, avatar }) => {
    const { Group, CylinderGeometry, SphereGeometry, BoxGeometry } = three;
    const world = buildOutdoor(three, scene, motion);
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

    const sign = (text: string, starCount: number, bright: boolean) => {
      const canvas = document.createElement("canvas");
      canvas.width = 256;
      canvas.height = 128;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = bright ? "#ffffff" : "#eef0f3";
      ctx.beginPath();
      ctx.roundRect(4, 4, 248, starCount ? 120 : 76, 24);
      ctx.fill();
      ctx.fillStyle = bright ? "#3b2a7a" : "#8a8f9c";
      ctx.font = "bold 34px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(text, 128, 54, 236);
      if (starCount) {
        ctx.fillStyle = "#8b5cf6";
        ctx.font = "bold 40px system-ui, sans-serif";
        ctx.fillText("★".repeat(starCount) + "☆".repeat(3 - starCount), 128, 106);
      }
      const sprite = new three.Sprite(new three.SpriteMaterial({ map: new three.CanvasTexture(canvas), depthTest: false }));
      sprite.scale.set(1.6, 0.8, 1);
      sprite.renderOrder = 5;
      return sprite;
    };

    let glow: Mesh | undefined;
    stops.forEach((stop, i) => {
      const p = at[i];
      const g = new Group();
      g.position.set(p.x, 0, p.z);
      const locked = stop.state === "locked";
      add(g, new CylinderGeometry(0.62, 0.7, 0.22, 18), locked ? "#b9bcc4" : stop.color, 0, 0.11);
      add(g, new CylinderGeometry(0.42, 0.42, 0.06, 18), locked ? "#d4d6dc" : "#ffffff", 0, 0.25);
      if (stop.state === "current") {
        glow = add(g, new CylinderGeometry(0.95, 0.95, 0.03, 24), stop.color, 0, 0.02);
        (glow.material as import("three").MeshStandardMaterial).transparent = true;
      }
      if (locked) add(g, new BoxGeometry(0.22, 0.2, 0.12), "#8a8f9c", 0, 0.38);
      // Koda stands on the current stop, and its name is shown under the map:
      // no sign there, so nothing covers Koda's face. Other signs sit beside
      // their stop, on the outside of the bend.
      if (stop.state !== "current") {
        const label = sign(`${i + 1}. ${stop.label}`, stop.state === "done" ? Math.max(1, Math.min(3, stop.stars)) : 0, !locked);
        const side = p.x >= 0 ? 1 : -1;
        label.position.set(side * 1.25, 0.75, 0);
        g.add(label);
      }
      root.add(g);
    });
    /* A soft halo that breathes under the current stop. */
    const halo = glow;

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
      pickables: () => new Map<string, Object3D>(),
      orbit: { target: { x: to.x, y: 0, z: to.z - 2.4 }, yawLimit: 0.7, minPitch: 0.35, maxPitch: 1.1 },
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
        if (halo && motion) {
          const s = 1 + Math.sin(clock * 3) * 0.08;
          halo.scale.set(s, 1, s);
          (halo.material as import("three").MeshStandardMaterial).opacity = 0.55 + Math.sin(clock * 3) * 0.2;
        }
        driveAvatar(avatar, koda.step(dt));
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
