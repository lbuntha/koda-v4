import type { Group, Object3D, Mesh, BufferGeometry } from 'three';
import { createActor, driveAvatar, type PlaceContext } from '../../kit/world3d';
import { cell, initial, type Pond, type State } from '../internal/rules';

export function buildPond(
  { three: T, scene, camera, avatar, motion }: PlaceContext,
  p: Pond,
  read: () => { state: State; win: boolean },
) {
  const w = p.rows[0].length;
  const gap = 2.06;
  const pos = (at: number) => ({
    x: ((at % w) - (w - 1) / 2) * gap,
    z: (Math.floor(at / w) - 1) * gap,
    y: 0,
  });
  const group = (parent: Object3D, x = 0, y = 0, z = 0) => {
    const g = new T.Group();
    parent.add(g);
    g.position.set(x, y, z);
    return g;
  };
  const objects: Mesh[] = [];
  const mats = new Map<string, InstanceType<typeof T.MeshStandardMaterial>>();
  function mesh(parent: Object3D, geo: BufferGeometry, c: string, x: number, y: number, z: number) {
    if (!mats.has(c)) mats.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.79 }));
    const obj = new T.Mesh(geo, mats.get(c));
    objects.push(obj);
    parent.add(obj);
    obj.position.set(x, y, z);
    obj.receiveShadow = true;
    obj.castShadow = true;
    return obj;
  }
  const sphere = new T.SphereGeometry(1, 18, 12);
  const ball = (parent: Object3D, c: string, x: number, y: number, z: number, a: number, b = a, d = a) => {
    const m = mesh(parent, sphere, c, x, y, z);
    m.scale.set(a, b, d);
    return m;
  };
  const boxes = new Map<string, BufferGeometry>();
  function box(
    parent: Object3D,
    c: string,
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    d: number,
    r = 0.1,
  ) {
    const id = [a, b, d, r].join('/');
    if (!boxes.has(id)) {
      const geo = new T.BoxGeometry(a, b, d, 8, 6, 8);
      const v = geo.attributes.position,
        point = new T.Vector3(),
        base = new T.Vector3(),
        max = new T.Vector3(a / 2 - r, b / 2 - r, d / 2 - r),
        min = max.clone().negate();
      for (let i = 0; i < v.count; i++) {
        point.fromBufferAttribute(v, i);
        base.copy(point).clamp(min, max);
        point.sub(base).normalize().multiplyScalar(r).add(base);
        v.setXYZ(i, point.x, point.y, point.z);
      }
      geo.computeVertexNormals();
      boxes.set(id, geo);
    }
    return mesh(parent, boxes.get(id)!, c, x, y, z);
  }
  const ringGeo = new T.TorusGeometry(1, 0.032, 6, 36);
  function ripple(x: number, z: number, size: number) {
    const o = mesh(scene, ringGeo, '#abf6fa', x, -0.38, z);
    o.rotation.x = Math.PI / 2;
    o.scale.set(size, size, 0.5);
    o.castShadow = false;
    return o;
  }
  scene.background = new T.Color('#79dce5');
  scene.add(new T.HemisphereLight(0xfff9f6, 0xcde5ff, 1.86));
  const sun = new T.DirectionalLight(0xfff2d6, 2.05);
  sun.position.set(-4, 9, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 0.1, far: 24 });
  sun.shadow.bias = -0.00055;
  sun.shadow.normalBias = 0.025;
  scene.add(sun);
  camera.position.set(0, 8.5, 7.5);
  camera.lookAt(0, 0.3, 0);
  const water = mesh(scene, new T.PlaneGeometry(42, 42), '#49c8d9', 0, -0.4, 0);
  water.rotation.x = -Math.PI / 2;
  water.castShadow = false;
  function flower(parent: Object3D, x: number, y: number, z: number, r: number) {
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ball(
        parent,
        '#ff81b6',
        x + r * 0.6 * Math.sin(a),
        y,
        z + r * 0.6 * Math.cos(a),
        r * 0.46,
        r * 0.35,
        r * 0.56,
      ).rotation.y = a;
    }
    ball(parent, '#fff1ae', x, y + r * 0.24, z, r * 0.46, r * 0.31, r * 0.46);
  }
  function leaf(parent: Object3D, x: number, y: number, z: number, r: number) {
    ball(parent, '#07865b', x, y, z, r * 0.55, r * 0.32, r).rotation.y = -0.7;
    ball(parent, '#b6ff9c', x, y + r * 0.28, z, r * 0.075, r * 0.04, r * 0.82).rotation.y = -0.7;
  }
  function duck(parent: Object3D, baby: boolean) {
    const body = group(parent);
    const color = baby ? '#ffde73' : '#fffaf2';
    ball(body, color, 0, 0.34, 0, 0.45, 0.34, 0.51);
    ball(body, color, 0, 0.73, 0.13, 0.47, 0.44, 0.44);
    for (const k of [-1, 1]) {
      ball(body, '#ff8e39', k * 0.17, 0.075, 0.21, 0.13, 0.06, 0.19);
      ball(body, baby ? '#ffbd4a' : '#ffead3', k * 0.39, 0.38, -0.015, 0.129, 0.17, 0.3).rotation.x = 0.36;
      ball(body, '#32243c', k * 0.195, 0.83, 0.514, 0.065, 0.082, 0.055);
      ball(body, '#ffffff', k * 0.195 - 0.012, 0.863, 0.559, 0.021);
      ball(body, '#ff9995', k * 0.312, 0.724, 0.44, 0.072, 0.033, 0.038);
    }
    ball(body, '#ff8727', 0, 0.697, 0.59, 0.179, 0.074, 0.154);
    ball(body, color, -0.045, 1.135, 0.14, 0.08, 0.16, 0.074).rotation.z = 0.6;
    ball(body, color, 0.07, 1.129, 0.13, 0.066, 0.13, 0.062).rotation.z = -0.48;
    return body;
  }
  const bridge = group(scene);
  const pad = group(scene);
  const babies: Group[] = [];
  const badges: Group[] = [];
  const mother = duck(scene, false);
  const ripples: Mesh[] = [];
  let rand = 17;
  const random = () => (rand = (rand * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 3 * w; i++) {
    const { x, z } = pos(i),
      tile = cell(p.rows, i);
    if (tile === '~') {
      ripples.push(ripple(x, z, 0.46));
      continue;
    }
    const g = group(scene, x, 0, z);
    if (tile === 'H' || tile === 'B') {
      const board = tile === 'B' ? bridge : g;
      if (tile === 'B') board.position.set(x, 0, z);
      for (let j = -2; j <= 2; j++)
        box(board, j % 2 ? '#eaa66c' : '#ffd29b', 0, -0.11, j * 0.385, 1.965, 0.23, 0.37, 0.065);
      for (const dx of [-0.8, 0.8])
        for (const dz of [-0.76, 0.76]) {
          const post = mesh(g, new T.CylinderGeometry(0.115, 0.139, 0.85, 12), '#bd7649', dx, -0.211, dz);
          ball(g, '#ffe0b2', dx, post.position.y + 0.432, dz, 0.115, 0.024, 0.115);
        }
      if (tile === 'H') {
        mother.position.set(x + 0.34, 0.01, z - 0.26);
        mother.rotation.y = x > 0 ? -0.55 : 0.55;
      }
      continue;
    }
    box(g, '#40ad8c', 0, -0.353, 0, 1.96, 0.57, 1.96, 0.22);
    box(g, i % 2 ? '#9ce580' : '#abeb89', 0, -0.135, 0, 1.98, 0.29, 1.98, 0.14);
    for (let t = 0; t < 6; t++) {
      const a = random() * 6.28;
      ball(
        g,
        t % 2 ? '#78d478' : '#c8f596',
        0.78 * Math.sin(a),
        0.01,
        0.78 * Math.cos(a),
        0.07,
        0.009,
        0.044,
      );
    }
    if (tile === '*') {
      pad.position.set(x, 0.06, z);
      mesh(pad, new T.CylinderGeometry(0.57, 0.62, 0.12, 32), '#7a57db', 0, 0, 0);
      for (let j = 0; j < 3; j++) box(pad, '#fffaf2', 0, 0.073, 0.2 * (j - 1), 0.58, 0.04, 0.13, 0.018);
    }
    if (tile === 'F' || tile === 'L') {
      const d = duck(scene, true);
      d.position.set(x, 0, z);
      d.rotation.y = x > 0 ? -0.35 : 0.35;
      const id = p.ducks.indexOf(i);
      babies[id] = d;
      const badge = group(scene, x + 0.5, 0.18, z + 0.53);
      badges[id] = badge;
      if (p.match) {
        ball(badge, '#ffffff', 0, 0, 0, 0.39, 0.09, 0.39);
        if (id === 0) flower(badge, 0, 0.115, 0, 0.27);
        else leaf(badge, 0, 0.14, 0, 0.28);
        badge.rotation.x = 0.58;
      }
    }
  }
  // Lotus leaves and the bank sit outside the puzzle, never on a playable square.
  for (const k of [-1, 1]) {
    for (let j = 0; j < 8; j++) {
      const x = k * (w * 1.03 + 1.04 + random() * 0.62),
        z = j * 1.23 - 5.8;
      const a = group(scene, x, -0.41, z);
      ball(a, '#37b997', 0, 0, 0, 0.88, 0.17, 0.86);
      for (let i = 0; i < 4; i++) {
        const l = ball(
          a,
          ['#42b881', '#55cd8d', '#89de83', '#249e88'][i],
          (random() - 0.5) * 1.16,
          0.34,
          random() - 0.5,
          0.35,
          0.4 + random() * 0.58,
          0.34,
        );
        l.rotation.z = (random() - 0.5) * 1.6;
      }
      if (j % 2) flower(a, 0, 1, 0, 0.369);
    }
    for (let j = 0; j < 5; j++) {
      const x = k * (w * 1.03 + 0.46 + random() * 0.35),
        z = j * 1.65 - 3.66;
      ball(scene, '#3bc28c', x, -0.353, z, 0.42, 0.063, 0.41);
      if (j % 2 === 0) flower(scene, x, -0.235, z, 0.27);
    }
  }
  for (let j = 0; j < 24; j++) {
    const x = random() * 12 - 6,
      z = random() * 10 - 5;
    if (Math.abs(x) > w + 0.15 || Math.abs(z) > 3.14) ripples.push(ripple(x, z, 0.06 + random() * 0.16));
  }
  for (let i = 0; i < 7; i++) {
    const x = -4.4 + i * 1.47,
      z = -4.48 + random() * 0.45;
    ball(scene, '#36ba97', x, -0.37, z, 0.58, 0.064, 0.493);
    if (i % 3 === 0) flower(scene, x, -0.21, z, 0.32);
  }
  const start = pos(p.start);
  const actor = createActor(start, 0.36);
  avatar.root.scale.setScalar(1.02);
  scene.add(avatar.root);
  let previous = initial(p),
    won = false,
    time = 0,
    elapsed = 1,
    lastFrame = 0;
  const trail: number[] = [];
  const origins = babies.map((b) => b.position.clone());
  const targets = origins.map((o) => o.clone());
  return {
    landed: (s: State) => !motion || (s === previous && elapsed >= 0.41),
    frame: w === 4 ? 1.32 : 1.08,
    pickables: () => new Map<string, Object3D>(),
    update(dt: number, now: number) {
      // World3D caps idle time. Catch up in small physics steps on slower devices.
      const delta = lastFrame ? Math.min(0.18, (now - lastFrame) / 1000) : dt;
      lastFrame = now;
      dt = motion ? Math.max(dt, delta) : 0;
      const { state: s, win } = read();
      time += motion ? dt : 0;
      if (s !== previous || win !== won) {
        const target = pos(s.at);
        const reset = s.at === p.start && !s.joined.length && !s.open;
        if (reset) trail.length = 0;
        else if (s.at !== previous.at) trail.unshift(previous.at);
        if (s.at !== previous.at) {
          if (!motion || reset) actor.place(target, 0.31);
          else void actor.hopTo(target, 0.19);
        }
        if (win && !won && motion) void actor.cheer(0.85);
        elapsed = 0;
        babies.forEach((b, i) => {
          origins[i].copy(b.position);
          const n = s.joined.indexOf(i);
          const behind = trail[n];
          const inLine =
            n >= 0 &&
            !win &&
            behind !== undefined &&
            behind !== s.at &&
            previous.joined.includes(i) &&
            !p.ducks.some((at, j) => at === behind && !s.joined.includes(j));
          const point = n === -1 ? pos(p.ducks[i]) : inLine ? pos(behind) : pos(s.at);
          const side = n === 0 ? -1 : 1;
          targets[i].set(
            point.x + (n < 0 || inLine ? 0 : side * 0.61),
            0,
            point.z + (n < 0 || inLine ? 0 : 0.48),
          );
          if (n < 0) b.position.copy(targets[i]);
          if (n < 0) origins[i].copy(targets[i]);
          badges[i].visible = n < 0;
        });
        bridge.position.y = s.open ? (motion ? bridge.position.y : 0) : -1.4;
        pad.scale.y = s.open ? 0.55 : 1;
        previous = s;
        won = win;
      }
      if (s.open) bridge.position.y = Math.min(0, bridge.position.y + dt * 4);
      elapsed += dt;
      let remaining = dt;
      while (remaining > 0.04) {
        actor.step(0.04);
        remaining -= 0.04;
      }
      const pose = actor.step(remaining);
      driveAvatar(avatar, pose);
      avatar.root.rotation.x = -0.23;
      if (win) avatar.root.rotation.y = 0;
      mother.position.x = pos(p.home).x + (win ? 0.69 : 0.34);
      babies.forEach((b, i) => {
        const joined = s.joined.includes(i);
        const t = motion ? Math.min(1, Math.max(0, (elapsed - 0.08) / 0.32)) : 1;
        b.position.lerpVectors(origins[i], targets[i], t);
        b.position.y = 0.025 + 0.014 * Math.sin(time * 3 + i) + Math.sin(t * Math.PI) * 0.23;
        b.scale.setScalar(joined ? 0.58 : 0.92);
        b.rotation.x = -0.27;
        b.rotation.z = 0.056 * Math.sin(time * 3.1 + i);
      });
      mother.rotation.x = -0.27;
      mother.rotation.z = 0.045 * Math.sin(time * 2);
      ripples.forEach((r, i) => {
        r.scale.y = r.scale.x * (1 + 0.12 * Math.sin(time * 2 + i));
      });
    },
    dispose() {
      for (const geo of new Set(objects.map((m) => m.geometry))) geo.dispose();
      for (const mat of mats.values()) mat.dispose();
      sun.shadow.dispose();
    },
  };
}
