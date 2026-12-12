import type { Object3D } from "three";
import type { PlaceBuilder, PlaceHandle } from "../World3D";
import { createActor } from "../avatar/actor";
import { driveAvatar } from "../avatar/drive";
import { createDust } from "../effects/dust";
import { disposeTree } from "../avatar/loadAvatar";
import { TRAIL, clears, type Obstacle } from "./trailCourse";

export interface TrailHandle extends PlaceHandle {
  /** The child's tap: Koda jumps. False when it did nothing (in the air, down, arrived). */
  jump(): boolean;
  /** After a fall: Koda gets up back at the start and runs the trail again. */
  restart(): void;
}

export interface TrailEvents {
  /** An obstacle is coming up: time to jump. */
  onCue?(): void;
  /** Koda missed a jump and fell: the run stops until `restart`. */
  onFall?(): void;
  /** Koda jumped clear of an obstacle. */
  onClear?(): void;
  /** Koda reached the gate at the end. */
  onArrive(): void;
}


/**
 * The trail to a place: Koda runs on their own along a forest path; the child
 * taps to jump logs and puddles. A "Jump!" cue comes just before each one; a
 * missed jump trips Koda flat and the trail starts over. The camera watches
 * from the side and ahead, so the child sees Koda's face.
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
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 24 });
    sun.shadow.bias = -0.0008;
    root.add(sun, sun.target);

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
    add(root, new BoxGeometry(40, 0.2, length), "#8cc765", 0, -0.1, mid).receiveShadow = true;
    add(root, new BoxGeometry(TRAIL.width, 0.04, length), "#d8b98a", 0, 0.01, mid).receiveShadow = true;

    /* Trees, bushes and flowers on both sides, all the way along. */
    for (let z = TRAIL.start + 4, i = 0; z > TRAIL.end - 8; z -= 2.6, i++) {
      for (const side of [-1, 1]) {
        // The camera watches from the +x side: trees there stand well back so they never block Koda.
        const x = side < 0 ? -(2.6 + ((i * 7) % 5) * 0.55) : 7 + ((i * 7 + 3) % 5) * 0.8;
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
    const obstacles: (Obstacle & { passed: boolean; cued: boolean })[] = course.map((o) => {
      if (o.kind === "log") {
        const log = add(root, new CylinderGeometry(0.17, 0.17, TRAIL.width * 0.9, 10), "#8a5a35", 0, 0.17, o.z);
        log.rotation.z = Math.PI / 2;
      } else {
        add(root, new CylinderGeometry(0.75, 0.75, 0.03, 20), "#5bb4dc", 0, 0.03, o.z).scale.set(1.2, 1, 0.55);
      }
      return { ...o, passed: false, cued: false };
    });

    /* The gate at the end, in the place's colour. */
    const gate = new Group();
    gate.position.set(0, 0, TRAIL.end);
    add(gate, new CylinderGeometry(0.12, 0.14, 2.2, 8), "#8a5d3b", -1.3, 1.1);
    add(gate, new CylinderGeometry(0.12, 0.14, 2.2, 8), "#8a5d3b", 1.3, 1.1);
    const arch = add(gate, new TorusGeometry(1.3, 0.12, 8, 24, Math.PI), accent, 0, 2.2);
    arch.rotation.z = 0;
    root.add(gate);

    root.add(avatar.root);
    avatar.root.traverse((o) => (o.castShadow = true));
    const dust = createDust(three, root);
    /* Koda's standard moves: run, jump, stumble, stop, face the child, cheer. */
    const koda = createActor({ x: 0, y: 0, z: TRAIL.start }, Math.PI);
    koda.run(TRAIL.speed);
    let z: number = TRAIL.start;
    let arrived = false;
    let down = false;
    const CUE_AHEAD = 2.8; // a log can be cleared by a tap up to ~0.85 s after the cue: small children need that long
    const HIT_AT = 0.3; // the front edge of a log or puddle

    /* The camera runs ahead of Koda looking back: Koda runs toward the
       screen, face to the child, and each log comes into view at the bottom
       and slides toward Koda. Koda runs through the arch and stops just past
       it, so the arch frames Koda for the cheer. */
    const placeCamera = () => {
      camera.position.set(0.7, 2.7, z - 5);
      camera.lookAt(0, 0.65, z - 0.8);
    };
    camera.fov = 58;
    camera.updateProjectionMatrix();
    placeCamera();

    return {
      pickables: () => new Map(),
      jump() {
        return !arrived && !down && koda.jump();
      },
      restart() {
        for (const o of obstacles) o.passed = o.cued = false;
        down = false;
        arrived = false;
        koda.place({ x: 0, y: 0, z: TRAIL.start }, Math.PI);
        koda.run(TRAIL.speed);
      },
      update(dt) {
        const pose = koda.step(dt);
        z = pose.z;
        if (!arrived && !down) {
          for (const o of obstacles) {
            if (!o.cued && z <= o.z + CUE_AHEAD) {
              o.cued = true;
              events.onCue?.();
            }
            if (o.passed || z > o.z + HIT_AT) continue;
            if (clears(o.kind, pose.y)) {
              o.passed = true;
              void koda.yay(); // arms up mid-air, and keep running
              events.onClear?.();
            } else {
              // Missed: Koda trips over it and falls flat. The trail starts over.
              down = true;
              koda.fall();
              dust.puff(pose.x, 0, pose.z - 0.3, 1);
              events.onFall?.();
              break;
            }
          }
          if (z <= TRAIL.end - 1.2) {
            arrived = true;
            koda.run(0);
            void koda.cheer();
            events.onArrive();
          }
        }
        driveAvatar(avatar, pose);
        if (pose.footfall) dust.puff(pose.x, 0, pose.z + 0.1, pose.footfall * 0.5);
        if (pose.landed) dust.puff(pose.x, 0, pose.z, pose.landed);
        dust.update(dt);
        // The sun follows Koda so the shadow under them is always crisp.
        sun.position.set(3, 9, pose.z - 4);
        sun.target.position.set(0, 0, pose.z);
        placeCamera();
      },
      dispose() {
        dust.dispose();
        root.remove(avatar.root);
        scene.remove(root);
        scene.fog = null;
        disposeTree(root);
      },
    };
  };
}
