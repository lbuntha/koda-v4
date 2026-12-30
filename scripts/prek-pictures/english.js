// Pictures for words a Kindergarten child can sound out: bat, map, ship, tooth...
import * as THREE from 'three';

export function english(brushes) {
  const { group, ball, box, rod, mesh, lathe, mat, soft, eye, smile, letterModel, cast, things } = brushes;
  const white = '#fcfaff',
    wood = '#c98545',
    dark = '#8a4d2a',
    blue = '#2388ea',
    red = '#f3415c',
    green = '#3fb35c',
    purple = '#8458dd',
    skin = '#e9ad83',
    steel = '#a9b7cb';
  const view = (o, x = 0.25, y = -0.3, z = 0) => {
    o.rotation.set(x, y, z);
    return o;
  };
  const row = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
  const both = (fn) => [-1, 1].map(fn);
  const ring = (r, t, color, at, turn = [0, 0, 0], arc = Math.PI * 2, size = [1, 1, 1]) =>
    mesh(new THREE.TorusGeometry(r, t, 20, 64, arc), color, at, size, turn);
  // A flat shape with soft edges, from outline points.
  const cut = (points, depth, color, at = [0, 0, 0], curved = true) => {
    const p = points.map(([x, y]) => new THREE.Vector2(x, y));
    const shape = new THREE.Shape(curved ? new THREE.SplineCurve([...p, p[0]]).getPoints(90) : p);
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 5 });
    geo.translate(0, 0, -depth / 2);
    return mesh(geo, color, at);
  };
  const tube = (points, r, color) =>
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 120, r, 18), color);

  const figures = {
    bat: () =>
      group(
        both((d) => cut([[0, 0.35], [d * 0.8, 0.95], [d * 1.75, 0.6], [d * 1.6, -0.35], [d * 1.2, -0.05], [d * 0.85, -0.5], [d * 0.5, -0.1], [0, -0.45]], 0.1, '#6d4fc4', [0, 0, -0.1], false)),
        ball(0.6, soft('#8a6be0'), [0, 0, 0], [0.9, 1.2, 0.8]),
        ball(0.52, soft('#8a6be0'), [0, 0.72, 0.1]),
        both((d) => rod(0.2, 0.5, soft('#8a6be0'), [d * 0.3, 1.2, 0.05], [0, 0, -d * 0.2], 0.03)),
        both((d) => eye(d * 0.2, 0.78, 0.56, 0.1)),
        both((d) => rod(0.012, 0.16, white, [d * 0.1, 0.47, 0.6], undefined, 0.05)),
      ),
    cap: () =>
      view(
        group(
          mesh(new THREE.SphereGeometry(1.05, 48, 32, 0, Math.PI * 2, 0, Math.PI / 2), blue, [0, -0.3, 0], [1, 1, 1.05]),
          rod(1.06, 0.16, '#1766bb', [0, -0.3, 0]),
          ball(0.9, red, [0, -0.34, 1.15], [1.05, 0.1, 0.95]),
          ball(0.13, red, [0, 0.77, 0]),
        ),
        0.4,
        -0.75,
      ),
    map: () =>
      view(
        group(
          row(3, (i) => box(0.95, 1.9, 0.08, 0.03, i % 2 ? '#e8f6dd' : '#d2efc4', [(i - 1) * 0.9, 0, i % 2 ? 0.08 : 0], [0, i % 2 ? 0.28 : -0.28, 0])),
          tube([[-1.25, 0.65, 0.2], [-0.7, 0.2, 0.2], [-0.2, 0.45, 0.24], [0.4, -0.1, 0.24], [1.2, 0.1, 0.25]], 0.07, blue),
          row(5, (i) => box(0.16, 0.06, 0.05, 0.02, '#8a4d2a', [-0.95 + i * 0.32, -0.6 + i * 0.09, 0.22], [0, 0, 0.3])),
          both((d) => box(0.4, 0.1, 0.07, 0.03, red, [0.85, -0.35, 0.27], [0, 0, (d * Math.PI) / 4])),
          ball(0.17, green, [-0.6, -0.1, 0.24], [1, 1, 0.4]),
        ),
        0.05,
        -0.12,
      ),
    ham: () =>
      view(
        group(
          ball(1, '#f0808c', [0.2, 0, 0], [1.25, 0.95, 0.85]),
          rod(0.74, 0.1, '#ffd9d6', [0.62, 0.02, 0.62], [Math.PI / 2 - 0.1, 0, -0.5]),
          rod(0.6, 0.12, '#f79aa2', [0.63, 0.03, 0.65], [Math.PI / 2 - 0.1, 0, -0.5]),
          rod(0.17, 0.16, white, [0.65, 0.04, 0.68], [Math.PI / 2 - 0.1, 0, -0.5]),
          rod(0.17, 0.8, white, [-1.2, 0.35, 0], [0, 0, 1.25]),
          both((d) => ball(0.2, white, [-1.57, 0.47 + d * 0.13, 0])),
        ),
        0.15,
        -0.1,
      ),
    pen: () =>
      group(
        rod(0.24, 1.9, blue, [0, 0.1, 0]),
        rod(0.25, 0.75, '#1766bb', [0, 1.1, 0]),
        rod(0.05, 0.5, steel, [0, -1.08, 0], undefined, 0.24),
        ball(0.06, '#22304d', [0, -1.36, 0]),
        box(0.1, 0.9, 0.1, 0.04, steel, [0.28, 0.98, 0.1]),
      ).rotateZ(-0.7),
    jet: () =>
      view(
        group(
          rod(0.42, 2.3, white, [0, 0, 0], [0, 0, Math.PI / 2]),
          ball(0.42, white, [-1.15, 0, 0], [1.7, 1, 1]),
          rod(0.42, 0.7, white, [1.45, 0.08, 0], [0, 0, -Math.PI / 2], 0.16),
          both((d) => box(0.75, 0.1, 1.5, 0.05, blue, [0.15, -0.05, d * 0.95], [0, d * 0.45, 0])),
          both((d) => box(0.42, 0.08, 0.6, 0.04, blue, [1.6, 0.12, d * 0.4], [0, d * 0.45, 0])),
          box(0.5, 0.85, 0.1, 0.05, red, [1.6, 0.55, 0], [0, 0, -0.35]),
          row(4, (i) => ball(0.1, '#69c7f5', [-0.85 + i * 0.42, 0.12, 0.39], [1, 1, 0.4])),
          ball(0.22, '#69c7f5', [-1.5, 0.2, 0], [1, 0.6, 1.2]),
        ),
        0.45,
        0.35,
        -0.15,
      ),
    pin: () => group(rod(0.05, 2.2, steel, [0, -0.35, 0], undefined, 0.07), rod(0.015, 0.4, steel, [0, -1.6, 0], undefined, 0.05), ball(0.42, red, [0, 0.95, 0])).rotateZ(-0.5),
    bib: () =>
      view(
        group(
          cut([[-0.95, 0.35], [-0.6, 0.55], [0, 0.15], [0.6, 0.55], [0.95, 0.35], [1.05, -0.5], [0.6, -1.15], [0, -1.3], [-0.6, -1.15], [-1.05, -0.5]], 0.12, '#8fd3f8'),
          ring(0.72, 0.1, '#2388ea', [0, 0.72, 0], [0, 0, -0.35], Math.PI + 0.7),
          ball(0.36, '#ff9d3c', [0, -0.5, 0.12], [1, 1, 0.35]),
          both((d) => ball(0.14, '#ff9d3c', [d * 0.28, -0.2, 0.12], [1, 1, 0.4])),
          both((d) => eye(d * 0.13, -0.45, 0.25, 0.045)),
        ),
        0.05,
        -0.18,
      ),
    pot: () =>
      view(
        group(
          rod(0.98, 1.1, '#e8474f', [0, -0.2, 0], undefined, 1.05),
          rod(1.13, 0.12, '#c22e3a', [0, 0.36, 0]),
          mesh(new THREE.SphereGeometry(1.05, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), '#f3646b', [0, 0.4, 0], [1, 0.38, 1]),
          ball(0.17, '#22304d', [0, 0.88, 0]),
          both((d) => ring(0.24, 0.09, '#22304d', [d * 1.18, 0, 0], [Math.PI / 2, 0, 0])),
        ),
        0.32,
        -0.3,
      ),
    mop: () =>
      group(
        rod(0.08, 2.4, wood, [0, 0.5, 0]),
        rod(0.3, 0.3, blue, [0, -0.72, 0]),
        row(13, (i) => {
          const a = (i / 13) * Math.PI * 2;
          return tube([[Math.sin(a) * 0.15, -0.8, Math.cos(a) * 0.15], [Math.sin(a) * 0.45, -1.1, Math.cos(a) * 0.4], [Math.sin(a) * 0.75, -1.65, Math.cos(a) * 0.6]], 0.13, soft(i % 2 ? '#f3f6fb' : '#d5e2f3'));
        }),
      ).rotateZ(-0.25),
    top: () =>
      view(
        group(
          lathe([[0, -1.2], [0.1, -1.1], [0.95, 0], [1.05, 0.25], [0.8, 0.55], [0.16, 0.65], [0.13, 1.3], [0, 1.35]], purple),
          rod(1.0, 0.16, '#ff9a3c', [0, 0.1, 0], undefined, 1.06),
          rod(0.52, 0.12, '#43c6b2', [0, -0.55, 0], undefined, 0.6),
        ),
        0.25,
        0,
        0.2,
      ),
    rug: () =>
      view(
        group(
          box(2.7, 0.1, 1.7, 0.04, red),
          box(2.2, 0.06, 1.25, 0.02, '#ffb36b', [0, 0.05, 0]),
          box(1.7, 0.06, 0.8, 0.02, purple, [0, 0.08, 0]),
          both((d) => row(8, (i) => box(0.28, 0.06, 0.09, 0.02, white, [d * 1.45, 0, -0.7 + i * 0.2]))),
        ),
        0.85,
        -0.3,
      ),
    ship: () =>
      group(
        cut([[-1.6, -0.2], [1.75, -0.2], [1.25, -1.05], [-1.25, -1.05]], 0.7, '#25427e', [0, 0, 0], false),
        box(2.1, 0.5, 0.7, 0.08, white, [-0.1, 0.12, 0]),
        box(1.3, 0.42, 0.6, 0.08, white, [-0.1, 0.55, 0]),
        both((d) => [rod(0.2, 0.6, red, [-0.1 + d * 0.35, 1, 0]), rod(0.21, 0.13, '#22304d', [-0.1 + d * 0.35, 1.28, 0])]),
        row(4, (i) => ball(0.11, '#69c7f5', [-0.85 + i * 0.5, 0.12, 0.36], [1, 1, 0.4])),
        row(4, (i) => ball(0.42, '#35b1f0', [-1.35 + i * 0.9, -1.25, 0.25], [1.35, 0.5, 0.8])),
      ),
    box: () =>
      view(
        group(
          box(2, 1.4, 1.4, 0.05, '#d9a066', [0, -0.35, 0]),
          box(1.8, 0.06, 1.2, 0.02, '#8f5f34', [0, 0.34, 0]),
          both((d) => box(0.8, 0.07, 1.36, 0.03, '#e8b780', [d * 1.3, 0.52, 0], [0, 0, d * 0.5])),
          box(1.96, 0.07, 0.7, 0.03, '#e8b780', [0, 0.5, 0.95], [0.6, 0, 0]),
          box(0.3, 1.38, 0.03, 0.01, '#f2d6ae', [0, -0.36, 0.71]),
        ),
        0.42,
        -0.4,
      ),
    shell: () =>
      view(
        group(
          row(9, (i) => {
            const a = (i - 4) * 0.27;
            return ball(1.05, i % 2 ? '#ff9db3' : '#ffc4d0', [Math.sin(a) * 0.62, Math.cos(a) * 0.62 - 0.35, 0], [0.2, 1, 0.3], [0, 0, -a]);
          }),
          ball(0.38, '#ff9db3', [0, -0.68, 0.05], [1.5, 0.6, 0.8]),
        ),
        0,
        -0.2,
      ),
    sheep: () =>
      group(
        row(14, (i) => {
          const a = (i / 14) * Math.PI * 2;
          return ball(0.42, soft(white), [Math.cos(a) * 0.92 + 0.15, Math.sin(a) * 0.58, 0]);
        }),
        ball(0.95, soft(white), [0.15, 0, 0.05], [1.1, 0.75, 0.75]),
        both((d) => both((e) => rod(0.13, 0.75, '#3a3f52', [0.15 + d * 0.55, -1, e * 0.25]))),
        ball(0.47, soft('#3a3f52'), [-1.05, 0.28, 0.35], [0.85, 1.05, 0.9]),
        both((d) => ball(0.2, soft('#3a3f52'), [-1.05 + d * 0.45, 0.48, 0.3], [1.3, 0.55, 0.6])),
        ball(0.3, soft(white), [-1.05, 0.75, 0.38], [1.2, 0.8, 1]),
        both((d) => [ball(0.1, white, [-1.05 + d * 0.16, 0.36, 0.76]), ball(0.055, '#20242e', [-1.05 + d * 0.16, 0.36, 0.85])]),
      ),
    cheese: () =>
      view(
        group(
          cut([[-1.4, -0.6], [1.4, -0.6], [1.4, 0.7]], 1.2, '#ffc641', [0, 0, 0], false),
          [[0.9, -0.1, 0.2], [0.2, -0.32, 0.16], [0.6, 0.2, 0.12], [-0.5, -0.38, 0.12], [1.1, -0.42, 0.11]].map(([x, y, r]) => ball(r, '#df9726', [x, y, 0.66], [1, 1, 0.25])),
        ),
        0.3,
        -0.4,
      ),
    bench: () =>
      view(
        group(
          row(3, (i) => box(2.8, 0.12, 0.27, 0.05, wood, [0, -0.2, -0.3 + i * 0.32])),
          row(2, (i) => box(2.8, 0.27, 0.12, 0.05, wood, [0, 0.35 + i * 0.4, -0.52])),
          both((d) => [box(0.13, 0.85, 0.13, 0.04, '#3b5b8c', [d * 1.1, -0.62, 0.3]), box(0.13, 1.85, 0.13, 0.04, '#3b5b8c', [d * 1.1, -0.1, -0.6])]),
        ),
        0.3,
        -0.4,
      ),
    bath: () =>
      view(
        group(
          mesh(new THREE.SphereGeometry(1.4, 64, 32, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), white, [0, 0.2, 0], [1, 0.72, 0.62]),
          mesh(new THREE.TorusGeometry(1.36, 0.1, 18, 72), white, [0, 0.22, 0], [1, 0.62, 1], [Math.PI / 2, 0, 0]),
          mesh(new THREE.CircleGeometry(1.32, 48), '#59c5f2', [0, 0.18, 0], [1, 0.62, 1], [-Math.PI / 2, 0, 0]),
          [[-0.6, 0.35, 0.1, 0.32], [-0.1, 0.4, 0.25, 0.26], [0.35, 0.34, 0.05, 0.3], [-0.35, 0.55, -0.1, 0.24], [0.75, 0.32, 0.2, 0.2]].map(([x, y, z, r]) => ball(r, mat('#eefaff', { roughness: 0.1 }), [x, y, z])),
          both((d) => ball(0.17, '#f0a92e', [d * 0.75, -0.85, 0.35])),
          tube([[1.3, 0.15, -0.3], [1.3, 0.95, -0.3], [0.95, 0.95, -0.2], [0.9, 0.7, -0.15]], 0.08, steel),
        ),
        0.4,
        -0.15,
      ),
    tooth: () =>
      group(
        ball(0.95, mat(white, { roughness: 0.15, clearcoat: 1 }), [0, 0.35, 0], [1.05, 0.85, 0.75]),
        both((d) => ball(0.52, mat(white, { roughness: 0.15, clearcoat: 1 }), [d * 0.5, 0.85, 0], [1, 0.75, 1])),
        both((d) => rod(0.14, 1.2, mat(white, { roughness: 0.15, clearcoat: 1 }), [d * 0.5, -0.65, 0], [0, 0, d * 0.1], 0.44)),
        both((d) => ball(0.14, mat(white, { roughness: 0.15 }), [d * 0.56, -1.25, 0])),
        both((d) => eye(d * 0.32, 0.4, 0.7, 0.1)),
        smile(0.15, 0.72),
        both((d) => ball(0.13, '#ffb0b8', [d * 0.6, 0.15, 0.6], [1, 0.6, 0.3])),
      ),
    thumb: () =>
      view(
        group(
          box(1.5, 1.25, 0.8, 0.32, soft(skin), [0.15, -0.55, 0]),
          row(4, (i) => box(0.95, 0.3, 0.5, 0.14, soft('#f0bb94'), [0.45, -0.13 - i * 0.29, 0.38])),
          rod(0.3, 1.25, soft(skin), [-0.42, 0.42, 0.1], [0, 0, 0.12], 0.27),
          ball(0.28, soft(skin), [-0.5, 1.05, 0.1]),
          ball(0.19, '#ffdccb', [-0.5, 1.02, 0.31], [0.9, 1.15, 0.4]),
          box(0.6, 0.95, 0.75, 0.12, blue, [1.15, -0.6, 0]),
        ),
        0.05,
        -0.15,
      ),
    dress: () =>
      group(
        lathe([[0, 0.1], [0.42, 0.1], [0.6, -0.35], [1.15, -1.3], [1.12, -1.38], [0, -1.3]], '#f0569f'),
        box(0.95, 0.85, 0.5, 0.16, '#f0569f', [0, 0.45, 0]),
        both((d) => ball(0.3, '#f77fb8', [d * 0.55, 0.72, 0], [1, 0.85, 0.9])),
        rod(0.46, 0.15, purple, [0, 0.08, 0]),
        ball(0.17, purple, [0, 0.08, 0.45]),
        row(7, (i) => ball(0.1, white, [Math.sin((i - 3) * 0.42) * 0.92, -0.95, Math.cos((i - 3) * 0.42) * 0.9], [1, 1, 0.5])),
        ring(0.24, 0.05, white, [0, 0.88, 0.1], [0.5, 0, 0]),
      ),
    doll: () =>
      group(
        ball(0.62, '#6b3b26', [0, 0.72, -0.08], [1.1, 1.05, 1]),
        ball(0.56, soft(skin), [0, 0.62, 0.12]),
        both((d) => [ball(0.27, '#6b3b26', [d * 0.75, 0.55, 0]), ball(0.13, red, [d * 0.58, 0.72, 0.1])]),
        both((d) => eye(d * 0.2, 0.65, 0.62, 0.08)),
        smile(0.42, 0.63),
        both((d) => ball(0.1, '#ff9c9c', [d * 0.35, 0.48, 0.56], [1, 0.6, 0.3])),
        lathe([[0, 0.15], [0.3, 0.12], [0.85, -0.85], [0, -0.85]], '#43c6b2'),
        both((d) => rod(0.11, 0.7, soft(skin), [d * 0.6, -0.2, 0.05], [0, 0, d * 0.8])),
        both((d) => [rod(0.13, 0.45, soft(skin), [d * 0.27, -1.05, 0]), ball(0.18, red, [d * 0.27, -1.3, 0.08], [1, 0.7, 1.4])]),
      ),
    flag: () => {
      const cloth = new THREE.PlaneGeometry(2, 1.2, 60, 20);
      const p = cloth.attributes.position;
      for (let i = 0; i < p.count; i += 1) p.setY(i, p.getY(i) + Math.sin(p.getX(i) * 3) * 0.1);
      cloth.computeVertexNormals();
      return group(rod(0.08, 3, wood, [-1, -0.2, 0]), ball(0.15, '#ff9a3c', [-1, 1.35, 0]), mesh(cloth, green, [0.05, 0.62, 0]), ball(0.3, white, [0.1, 0.62, 0.02], [1, 1, 0.1]));
    },
    crab: () =>
      group(
        ball(0.95, red, [0, -0.2, 0], [1.2, 0.72, 0.8]),
        both((d) => [
          rod(0.07, 0.4, red, [d * 0.3, 0.6, 0.2]),
          ball(0.17, white, [d * 0.3, 0.85, 0.2]),
          ball(0.09, '#20242e', [d * 0.3, 0.87, 0.34]),
          rod(0.11, 0.65, red, [d * 1.25, 0.15, 0.1], [0, 0, -d * 0.7]),
          ball(0.38, red, [d * 1.55, 0.65, 0.1], [0.85, 1.05, 0.6]),
          cut([[d * 1.35, 1.1], [d * 1.55, 0.7], [d * 1.75, 1.1]], 0.6, white, [0, 0, 0.1], false),
          row(3, (i) => rod(0.08, 0.7, '#d92f49', [d * (0.75 + i * 0.27), -0.78 + i * 0.12, 0], [0, 0, d * (0.35 + i * 0.25)])),
        ]),
        smile(-0.25, 0.76),
      ),
    bone: () =>
      group(rod(0.26, 1.7, white, [0, 0, 0], [0, 0, Math.PI / 2]), both((d) => both((e) => ball(0.4, white, [d * 0.98, e * 0.28, 0])))).rotateZ(0.5),
    gate: () =>
      view(
        group(
          both((d) => [box(0.28, 2.1, 0.28, 0.06, dark, [d * 1.4, 0, 0]), ball(0.2, dark, [d * 1.4, 1.12, 0])]),
          row(5, (i) => box(0.25, 1.5, 0.12, 0.05, white, [(i - 2) * 0.46, -0.05 + (i % 2 ? 0.08 : 0), 0])),
          both((d) => box(2.5, 0.2, 0.1, 0.04, white, [0, d * 0.4 - 0.05, 0.1])),
          ball(0.1, '#ff9a3c', [0.92, -0.05, 0.2]),
        ),
        0.1,
        -0.35,
      ),
    rope: () =>
      view(
        group(
          row(3, (i) => ring(0.92 - i * 0.06, 0.17, i % 2 ? '#c98f4f' : '#dba965', [0, -0.45 + i * 0.32, 0], [Math.PI / 2, 0, 0])),
          tube([[0.8, 0.2, 0.3], [1.2, 0.35, 0.6], [1.5, -0.1, 0.8], [1.4, -0.7, 0.9]], 0.15, '#dba965'),
          ball(0.2, '#a96f35', [1.4, -0.75, 0.9]),
        ),
        0.55,
        0,
      ),
  };  const at = (o, x, y, s, z = 0) => {
    const g = group(o);
    g.position.set(x, y, z);
    g.scale.setScalar(s);
    return g;
  };
  // Three tiles on a shelf spell the bat that flies over them.
  figures['cover-english'] = () =>
    group(
      box(5.2, 0.22, 1, 0.08, wood, [0, -1.28, 0]),
      ['b', 'a', 't'].map((c, i) =>
        group(
          box(1.36, 1.46, 0.4, 0.2, ['#ffffff', '#fff3e2', '#eef0ff'][i], [(i - 1) * 1.6, -0.42, 0]),
          at(letterModel(brushes, c, [blue, red, green][i]), (i - 1) * 1.6, i === 2 ? -0.5 : i ? -0.42 : -0.5, 0.4, 0.4),
        ),
      ),
      at(figures.bat(), 0.1, 1.15, 0.6),
      at(cast.frog(), -3.1, -0.75, 0.62, 0.3),
      at(things.apple(), 3.05, -0.75, 0.55, 0.3),
    );
  figures['cover-grade1-english'] = () =>
    group(
      at(things.cat(), -2.58, -0.12, 1.34, 0.3),
      ['c', 'a', 't'].map((c, i) => {
        const x = -0.65 + i * 1.62, y = i === 1 ? 0.24 : -0.1;
        return group(
          box(1.48, 1.7, 0.42, 0.2, white, [x, y, 0]),
          at(letterModel(brushes, c, [purple, blue, green][i]), x, y - 0.06, 0.45, 0.42),
        );
      }),
    );
  return figures;
}
