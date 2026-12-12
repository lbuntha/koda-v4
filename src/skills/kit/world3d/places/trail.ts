import type { Object3D } from "three";
import type { PlaceBuilder, PlaceHandle } from "../World3D";
import { airTime, arcHeight } from "../physics";
import { disposeTree } from "../avatar/loadAvatar";
import { TRAIL, clears, type Obstacle } from "./trailCourse";

export interface TrailHandle extends PlaceHandle {
  /** The child's tap: Koda jumps (ignored while already in the air). */
  jump(): void;
}

export interface TrailEvents {
  /** Koda bumped an obstacle: wobble, keep going. Never a fail. */
  onBump?(): void;
  /** Koda jumped clear of an obstacle. */
  onClear?(): void;
  /** Koda reached the gate at the end. */
  onArrive(): void;
}

const JUMP = 4.0;
const WOBBLE_SECONDS = 0.6;

/**
 * The trail to a place: Koda runs on their own along a forest path; the child
 * taps to jump logs and puddles. Bumping one only wobbles Koda and slows them a
 * moment, so a four-year-old can never lose. The camera follows from behind.
 */
export function buildTrail(course: readonly Obstacle[], events: TrailEvents, accent = "#7c5cf0"): PlaceBuilder<TrailHandle> {
  return ({ three, scene, camera, avatar }) => {
    const { Group, Mesh, MeshStandardMaterial, BoxGeometry, CylinderGeometry, SphereGeometry, ConeGeometry, TorusGeometry, Color } = three;
    const root = new Group();
    scene.add(root);
    scene.background = new Color("#a9dcf5");
    scene.fog = new three.Fog("#cdeaf6", 10, 26);
    root.add(new three.HemisphereLight("#eaf7ff", "#6a8f4e", 1.3));
    const sun = new three.DirectionalLight("#fff3df", 2);
    sun.position.set(4, 9, 3);
    root.add(sun);

    const materials = new Map<string, InstanceType<typeof MeshStandardMaterial>>();
    const add = (parent: Object3D, geometry: import("three").BufferGeometry, color: string, x = 0, y = 0, z = 0) => {
      let m = materials.get(color);
      if (!m) materials.set(color, (m = new MeshStandardMaterial({ color, roughness: 0.85, flatShading: true })));
      const mesh = new Mesh(geometry, m);
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    };

    const length = TRAIL.start - TRAIL.end + 20;
    const mid = (TRAIL.start + TRAIL.end) / 2;
    add(root, new BoxGeometry(40, 0.2, length), "#8cc765", 0, -0.1, mid);
    add(root, new BoxGeometry(TRAIL.width, 0.04, length), "#d8b98a", 0, 0.01, mid);

    /* Trees, bushes and flowers on both sides, all the way along. */
    for (let z = TRAIL.start + 4, i = 0; z > TRAIL.end - 8; z -= 2.6, i++) {
      for (const side of [-1, 1]) {
        const x = side * (2.6 + ((i * 7 + (side > 0 ? 3 : 0)) % 5) * 0.55);
        const t = new Group();
        t.position.set(x, 0, z + side * 0.7);
        add(t, new CylinderGeometry(0.13, 0.18, 1.1, 7), "#8a5d3b", 0, 0.55);
        if ((i + (side > 0 ? 1 : 0)) % 3 === 0) add(t, new ConeGeometry(0.75, 1.6, 8), "#3f8a4a", 0, 1.7);
        else add(t, new SphereGeometry(0.75, 9, 7), i % 2 ? "#5aa646" : "#6cb854", 0, 1.6);
        root.add(t);
        if (i % 2 === 0) {
          add(root, new SphereGeometry(0.3, 8, 6), "#77b95a", side * 1.7, 0.15, z - 1.2).scale.set(1.3, 0.8, 1);
          add(root, new SphereGeometry(0.07, 6, 5), side > 0 ? "#ef7aa8" : "#a77ee8", side * 1.75, 0.38, z - 1.1);
        }
      }
    }

    /* Obstacles: a log across the path, or a puddle. */
    const obstacles = course.map((o) => {
      if (o.kind === "log") {
        const log = add(root, new CylinderGeometry(0.17, 0.17, TRAIL.width * 0.9, 10), "#8a5a35", 0, 0.17, o.z);
        log.rotation.z = Math.PI / 2;
      } else {
        add(root, new CylinderGeometry(0.75, 0.75, 0.03, 20), "#5bb4dc", 0, 0.03, o.z).scale.set(1.2, 1, 0.55);
      }
      return { ...o, passed: false };
    });

    /* The gate at the end, in the place's colour. */
    const gate = new Group();
    gate.position.set(0, 0, TRAIL.end);
    add(gate, new CylinderGeometry(0.12, 0.14, 2.2, 8), "#8a5d3b", -1.3, 1.1);
    add(gate, new CylinderGeometry(0.12, 0.14, 2.2, 8), "#8a5d3b", 1.3, 1.1);
    const arch = add(gate, new TorusGeometry(1.3, 0.12, 8, 24, Math.PI), accent, 0, 2.2);
    arch.rotation.z = 0;
    root.add(gate);

    avatar.root.position.set(0, 0, TRAIL.start);
    avatar.root.rotation.y = Math.PI;
    root.add(avatar.root);

    let z: number = TRAIL.start;
    let jumpAt = -1;
    let wobbleAt = -1;
    let clock = 0;
    let arrived = false;

    const placeCamera = () => {
      camera.position.set(0, 2.6, z + 4.6);
      camera.lookAt(0, 0.9, z - 3);
    };
    camera.fov = 55;
    camera.updateProjectionMatrix();
    placeCamera();

    return {
      pickables: () => new Map(),
      jump() {
        if (arrived) return;
        if (jumpAt < 0 || clock - jumpAt > airTime(JUMP)) jumpAt = clock;
      },
      update(dt) {
        clock += dt;
        const inAir = jumpAt >= 0 && clock - jumpAt <= airTime(JUMP);
        const height = inAir ? arcHeight(clock - jumpAt, JUMP) : 0;
        const wobbling = wobbleAt >= 0 && clock - wobbleAt < WOBBLE_SECONDS;
        if (!arrived) {
          z -= TRAIL.speed * (wobbling ? 0.35 : 1) * dt;
          for (const o of obstacles) {
            if (o.passed || z > o.z) continue;
            o.passed = true;
            if (clears(o.kind, height)) events.onClear?.();
            else {
              wobbleAt = clock;
              events.onBump?.();
            }
          }
          if (z <= TRAIL.end + 1.4) {
            z = TRAIL.end + 1.4;
            arrived = true;
            events.onArrive();
          }
        }
        avatar.root.position.z = z;
        const sinceWobble = clock - wobbleAt;
        avatar.root.rotation.z = wobbling ? Math.sin(sinceWobble * 24) * 0.25 * (1 - sinceWobble / WOBBLE_SECONDS) : 0;
        avatar.setPose({
          jump: height,
          stride: arrived ? 0 : inAir ? 0.6 : Math.sin(clock * 12),
          delight: arrived ? 1 : inAir ? 0.4 : 0,
          wave: arrived ? Math.sin(clock * 6.5) : 0,
          blink: Math.sin(clock * 1.3) > 0.985 ? 1 : 0,
          tilt: wobbling ? 0.3 : 0,
        });
        placeCamera();
      },
      dispose() {
        root.remove(avatar.root);
        scene.remove(root);
        scene.fog = null;
        disposeTree(root);
      },
    };
  };
}
