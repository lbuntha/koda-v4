import type { Object3D } from "three";
import type { PlaceBuilder, PlaceHandle } from "../World3D";
import { createActor } from "../avatar/actor";
import { driveAvatar } from "../avatar/drive";
import { createDust } from "../effects/dust";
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

    root.add(avatar.root);
    avatar.root.traverse((o) => (o.castShadow = true));
    const dust = createDust(three, root);
    /* Koda's standard moves: run, jump, stumble, stop, face the child, cheer. */
    const koda = createActor({ x: 0, y: 0, z: TRAIL.start }, Math.PI);
    koda.run(TRAIL.speed);
    let z: number = TRAIL.start;
    let arrived = false;

    /* A three-quarter view from the side and a little ahead: the child sees
       Koda's face while running, and the logs coming up on the path. */
    const placeCamera = () => {
      camera.position.set(3.3, 2.3, z - 4.2);
      camera.lookAt(-0.1, 0.55, z - 2.1);
    };
    camera.fov = 58;
    camera.updateProjectionMatrix();
    placeCamera();

    return {
      pickables: () => new Map(),
      jump() {
        if (!arrived) koda.jump();
      },
      update(dt) {
        const pose = koda.step(dt);
        z = pose.z;
        if (!arrived) {
          for (const o of obstacles) {
            if (o.passed || z > o.z) continue;
            o.passed = true;
            if (clears(o.kind, pose.y)) events.onClear?.();
            else {
              koda.stumble();
              events.onBump?.();
            }
          }
          if (z <= TRAIL.end + 2.2) {
            arrived = true;
            koda.run(0);
            void koda.face(0).then(() => koda.cheer());
            events.onArrive();
          }
        }
        driveAvatar(avatar, pose);
        if (pose.footfall) dust.puff(pose.x, 0, pose.z + 0.1, pose.footfall * 0.5);
        if (pose.landed) dust.puff(pose.x, 0, pose.z, pose.landed);
        dust.update(dt);
        // The sun follows Koda so the shadow under them is always crisp.
        sun.position.set(4, 9, pose.z + 3);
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
