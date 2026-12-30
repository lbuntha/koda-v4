import * as THREE from 'three';

// Use the shared toy lights and camera. All samples are shown before the experiment.
export function science({ group, ball, box, rod, mesh, eye, smile, things, more, day, cast, mat, lathe }) {
  const green = '#42b65d',
    blue = '#188aee',
    red = '#f3415c',
    brown = '#8c4930',
    white = '#fcfaff';
  const at = (o, x, y, z, s = 1) => {
    const g = group(o);
    g.position.set(x, y, z);
    g.scale.setScalar(s);
    return g;
  };
  const view = (o, x = 0.3, y = -0.28) => {
    o.rotation.set(x, y, 0);
    return o;
  };
  const row = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
  const panel = (color, h = 0.28, details = []) => view(group(box(2.6, h, 1.9, 0.09, color), details));
  const drop = () => group(ball(0.72, blue, [0, -0.3, 0]), rod(0.69, 1.26, blue, [0, 0.51, 0], undefined, 0.025));
  const rain = () =>
    group(
      at(more.cloud(), 0, 0.6, 0, 0.87),
      [-1, 0, 1].map((i) => at(drop(), i * 0.8, -0.61 + 0.16 * i, 0, 0.3)),
    );
  const stem = () => rod(0.075, 2, green);
  const leaf = () =>
    group(ball(0.83, green, [0, 0, 0], [1.45, 0.76, 0.3]), box(2.4, 0.09, 0.08, 0.04, '#247447', [-0.18, 0, 0.22]));
  const roots = () =>
    group(
      rod(0.14, 1.6, brown, [0, 0, 0], undefined, 0.24),
      [-1, 1].map((d) => row(3, (i) => rod(0.06, 1, brown, [d * 0.46, 0.45 - i * 0.53, 0], [0, 0, 0.91 * d], 0.1))),
    );
  const seedling = () =>
    group(
      stem(),
      at(roots(), 0, -1.55, 0, 0.7),
      [-1, 1].map((d) => at(view(leaf(), 0, 0).rotateZ(d * 0.45), d * 0.6, 0.63, 0, 0.58)),
    );
  // A sheet that hangs in soft waves; `paint(x, y)` may add a pattern.
  const drape = (w, h, material, paint, wave = 0.17) => {
    const geo = new THREE.PlaneGeometry(w, h, 96, 96);
    const p = geo.attributes.position;
    const colors = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i);
      const low = 0.5 - y / h;
      p.setZ(i, Math.sin(x * 4.1) * wave * (0.35 + low));
      p.setY(i, y + Math.cos(x * 4.1) * 0.07 * low);
      if (paint) colors.push(...new THREE.Color(paint(x, y)).toArray());
    }
    if (paint) geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return mesh(geo, mat(paint ? white : material.color, { side: THREE.DoubleSide, vertexColors: !!paint, ...material }));
  };
  // A loose heap, with grains or pebbles scattered on it.
  const heap = (color, bits) => {
    const top = (x, z) => 1.5 * Math.exp(-(x * x) / 0.9 - (z * z) / 0.7);
    const full = new THREE.RingGeometry(0.001, 1.6, 96, 48);
    const p = full.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getY(i);
      const edge = Math.max(0, 1 - Math.hypot(x, z) / 1.6);
      p.setXYZ(i, x, (top(x, z) + 0.12) * Math.min(1, edge * 5) + Math.sin(x * 9 + z * 5) * 0.025 * Math.min(1, edge * 5), z);
    }
    full.computeVertexNormals();
    return view(
      group(
        mesh(full, mat(color, { roughness: 0.95, clearcoat: 0, side: THREE.DoubleSide }), [0, -0.7, 0]),
        bits((x, z, lift = 0) => [x, top(x, z) - 0.56 + lift, z]),
      ),
      0.36,
      0,
    );
  };
  const tile = (color) => view(group(box(2.64, 0.52, 2, 0.19, color)), 0.54);
  const spikes = () =>
    group(
      row(3, (i) => rod(0.3, i === 1 ? 2.55 : 1.4, green, [(i - 1) * 0.66, i === 1 ? 0 : 0.02, 0])),
      box(1.83, 0.54, 0.53, 0.23, green, [0, -0.42, 0]),
      row(3, (i) => ball(0.3, green, [(i - 1) * 0.66, i === 1 ? 1.25 : 0.7, 0])),
      row(3, (i) => row(3, (j) => ball(0.052, white, [(i - 1) * 0.66, 0.51 - j * 0.31, 0.3]))),
    );
  const face = (c, ears) =>
    group(
      ball(1, c, [0, 0, 0], [1, 0.92, 0.87]),
      eye(-0.34, 0.1, 0.82, 0.126),
      eye(0.34, 0.1, 0.82, 0.126),
      smile(-0.22, 0.87),
      ears,
    );
  const figures = {
    water: drop,
    rain,
    storm: () =>
      group(
        at(more.cloud(), 0, 0.61, 0, 0.84),
        box(0.32, 1.04, 0.17, 0.06, '#f88824', [-0.1, -0.24, 0], [0, 0, -0.6]),
        box(0.78, 0.3, 0.2, 0.06, '#f88824', [0, -0.6, 0]),
        box(0.31, 1.23, 0.17, 0.06, '#f88824', [0, -1, 0], [0, 0, -0.58]),
      ),
    snow: () =>
      group(
        at(more.cloud(), 0, 0.61, 0, 0.9),
        [-1, 0, 1].map((d) =>
          row(3, (i) => box(0.13, 0.74, 0.12, 0.05, '#4fc3ff', [d * 0.88, -0.62, 0], [0, 0, (i * Math.PI) / 3])),
        ),
      ),
    ice: () =>
      view(
        group(
          box(2, 2, 2, 0.32, mat('#8be2ff', { clearcoat: 1 })),
          box(0.16, 0.85, 0.05, 0.024, white, [-0.58, 0.16, 1], [0, 0, -0.14]),
          ball(0.12, white, [-0.63, -0.51, 1]),
        ),
      ),
    cloth: () =>
      view(
        drape(2.5, 2.3, { roughness: 0.95, clearcoat: 0 }, (x, y) =>
          Math.abs(y + 0.85) < 0.09 || Math.abs(y + 0.62) < 0.05 || Math.abs(y - 0.95) < 0.07 ? '#ffffff' : '#a566ee',
        ),
        0.12,
        -0.32,
      ),
    sponge: () =>
      view(
        group(
          box(2.6, 1, 1.6, 0.3, mat('#ffcf4a', { roughness: 0.95, clearcoat: 0 }), [0, -0.12, 0]),
          box(2.6, 0.34, 1.6, 0.14, mat('#2fa866', { roughness: 1, clearcoat: 0 }), [0, 0.54, 0]),
          row(17, (i) =>
            ball(
              [0.12, 0.075, 0.1][i % 3],
              '#d3952b',
              [-1.05 + (i % 6) * 0.42 + (Math.floor(i / 6) % 2) * 0.17, 0.1 - Math.floor(i / 6) * 0.27, 0.79],
              [1, 0.8, 0.25],
            ),
          ),
          row(5, (i) => ball([0.1, 0.07][i % 2], '#d3952b', [1.3, 0.08 - (i % 2) * 0.35, -0.5 + i * 0.25], [0.25, 0.8, 1])),
          ball(0.34, mat('#dff6ff', { roughness: 0.05, transparent: true, opacity: 0.8 }), [-1.05, 0.95, 0.3]),
          ball(0.22, mat('#dff6ff', { roughness: 0.05, transparent: true, opacity: 0.8 }), [-0.55, 0.9, 0.55]),
        ),
        0.34,
        -0.34,
      ),
    plank: () =>
      view(
        group(
          [-1, 1].map((d) => [
            box(2.9, 0.26, 0.74, 0.05, mat(d > 0 ? '#d99a5b' : '#cb8948', { roughness: 0.85, clearcoat: 0 }), [0, 0, d * 0.39]),
            row(3, (i) => box(2.1 - i * 0.5, 0.02, 0.035, 0.009, '#9a5c2c', [(i - 1) * 0.28, 0.135, d * 0.39 + (i - 1) * 0.19])),
            ball(0.1, '#8a4d22', [d * 0.85, 0.13, d * 0.4], [1.5, 0.15, 0.8]),
          ]),
        ),
        0.75,
        -0.35,
      ),
    sheet: () =>
      view(
        group(
          drape(2.6, 2.1, { color: '#27d3bf', roughness: 0.06, clearcoat: 1, transparent: true, opacity: 0.72 }, null, 0.13),
          [-0.75, 0.05].map((x) => box(0.1, 1.05, 0.03, 0.014, white, [x, 0.2, 0.3], [0, 0, -0.3])),
        ),
        0.1,
        -0.3,
      ),
    paper: () =>
      view(
        group(
          box(1.9, 2.4, 0.06, 0.028, '#ffffff'),
          row(5, (i) => box(1.36, 0.06, 0.03, 0.012, '#9cc4ea', [0, 0.52 - i * 0.34, 0.04])),
          box(0.05, 2.38, 0.03, 0.012, '#f58c9c', [-0.76, 0, 0.035]),
          box(1.98, 2.48, 0.03, 0.014, '#b9cce4', [0, 0, -0.04]),
        ),
        0.12,
        -0.3,
      ).rotateZ(-0.08),
    'paper-towel': () =>
      view(
        group(
          rod(0.82, 2.1, mat('#ffffff', { roughness: 1, clearcoat: 0 }), [-0.35, 0, 0]),
          rod(0.3, 2.13, '#c99663', [-0.35, 0, 0]),
          box(1.25, 2.1, 0.07, 0.03, mat('#f4f8ff', { roughness: 1, clearcoat: 0 }), [0.42, 0, 0.78]),
          row(4, (i) =>
            row(3, (j) => ball(0.07, '#8fc3f5', [0.05 + j * 0.36, 0.72 - i * 0.48, 0.82], [1, 1, 0.3])),
          ),
        ),
        0.42,
        -0.2,
      ),
    'lamp-on': () =>
      group(
        ball(1.05, mat('#ffdcb5', { emissive: '#ffc27a', emissiveIntensity: 0.4, transparent: true, opacity: 0.5 }), [0, 0.35, -0.9], [1.5, 1.25, 0.2]),
        cast.lamp(),
        row(7, (i) => {
          const a = Math.PI * (0.02 + i * 0.16);
          return box(0.15, 0.48, 0.12, 0.05, mat('#ffab2e', { emissive: '#ff9a1a', emissiveIntensity: 0.4 }), [Math.cos(a) * 1.85, 0.4 + Math.sin(a) * 1.5, 0], [0, 0, a - Math.PI / 2]);
        }),
      ),
    glass: () =>
      view(
        group(
          box(2.3, 1.9, 0.15, 0.085, mat('#bfeafa', { transparent: true, opacity: 0.65 })),
          [-1, 1].map((i) => box(0.14, 1.3, 0.08, 0.035, white, [i * 0.16, 0.04, 0.08], [0, 0, -0.45])),
        ),
      ),
    bolt: () =>
      view(
        group(
          rod(0.24, 2, '#7d91b6'),
          rod(0.63, 0.48, '#90a8c9', [0, 1, 0]),
          box(1, 0.06, 0.11, 0.03, '#354e74', [0, 1.24, 0]),
          row(6, (i) => rod(0.33, 0.12, '#9caecb', [0, -0.92 + i * 0.22, 0])),
        ),
        0.46,
        -0.24,
      ).rotateZ(-0.55),
    magnet: () => view(group(box(1.4, 1, 1, 0.12, red, [-0.69, 0, 0]), box(1.4, 1, 1, 0.12, blue, [0.69, 0, 0]))),
    sand: () =>
      heap('#f3c47f', (on) => row(46, (i) => {
        const a = i * 2.4,
          r = 0.18 + (i / 46) * 1.15;
        return ball(0.035, i % 3 ? '#d99a4e' : '#fff0cf', on(Math.cos(a) * r, Math.sin(a) * r, 0.01));
      })),
    soil: () =>
      heap('#6d3a24', (on) => [
        row(22, (i) => {
          const a = i * 2.4,
            r = 0.3 + (i / 22) * 1;
          return ball(0.06 + (i % 3) * 0.03, i % 4 ? '#4f2817' : '#a8a3a6', on(Math.cos(a) * r, Math.sin(a) * r));
        }),
        row(9, (i) => ball(0.12, '#ff8f9c', on(-0.55 + i * 0.1, 0.72, 0.1 + Math.sin(i * 0.9) * 0.09))),
      ]),
    clay: () =>
      view(
        group(
          ball(1, mat('#c4663f', { roughness: 0.85, clearcoat: 0 }), [-0.45, -0.2, 0], [1.12, 0.85, 0.95]),
          ball(0.62, mat('#c4663f', { roughness: 0.85, clearcoat: 0 }), [-0.75, 0.45, 0.05], [1.15, 0.7, 1]),
          lathe([[0, -0.5], [0.42, -0.5], [0.62, -0.1], [0.55, 0.3], [0.62, 0.44], [0.52, 0.44], [0.44, 0.28], [0.5, -0.08], [0.34, -0.38], [0, -0.38]], mat('#d47a50', { roughness: 0.8, clearcoat: 0 }), [1.05, -0.5, 0.5]),
        ),
        0.32,
        0,
      ),
    cactus: spikes,
    leaf,
    roots,
    seedling,
    stem: () => group(stem(), rod(0.075, 0.83, green, [0.28, 0.17, 0], [0, 0, -0.78])),
    desert: () => group(at(tile('#e7a54e'), 0, -0.62, 0), at(spikes(), 0.37, 0.33, 0, 0.68)),
    forest: () =>
      group([-1, 0, 1].map((i) => at(communityTree(), i * 0.82, i === 0 ? 0.44 : -0.28, i === 0 ? -1 : 0, 0.75))),
    penguin: () =>
      group(
        ball(1, '#243354', [0, -0.42, 0], [0.94, 1.23, 0.85]),
        ball(0.8, white, [0, -0.52, 0.45], [1, 1.24, 0.65]),
        ball(0.98, '#243354', [0, 0.69, 0]),
        [-1, 1].map((d) => [
          ball(0.48, white, [d * 0.3, 0.61, 0.67]),
          eye(0.34 * d, 0.68, 1.12),
          ball(0.3, '#ff9a17', [d * 0.46, -1.5, 0.39], [1.3, 0.58, 1.5]),
        ]),
        ball(0.24, '#ff9314', [0, 0.42, 1.13], [1.21, 0.62, 1]),
      ),
    tadpole: () =>
      group(
        ball(0.68, '#448456', [-0.65, 0, 0]),
        eye(-0.82, 0.13, 0.63),
        eye(-0.4, 0.13, 0.63),
        ball(0.64, '#75b978', [0.48, 0.04, 0], [1.55, 0.44, 0.33], [0, 0, 0.23]),
      ),
    duckling: () =>
      group(
        ball(0.84, '#ffca44', [0, -0.59, 0], [1.25, 0.86, 0.95]),
        ball(0.86, '#ffda54', [0, 0.64, 0]),
        eye(-0.34, 0.73, 0.76),
        eye(0.34, 0.73, 0.76),
        ball(0.46, '#f58921', [0, 0.37, 0.83], [1, 0.4, 1]),
      ),
    kitten: () =>
      face(
        '#e89751',
        [-1, 1].map((d) => rod(0.44, 0.84, '#e89751', [d * 0.61, 0.79, 0], [0, 0, -d * 0.36], 0.045)),
      ),
    puppy: () =>
      face(
        '#dfb184',
        [-1, 1].map((d) => ball(0.37, '#743e25', [d * 0.95, 0.22, 0], [1, 1.78, 1])),
      ),
    basket: () =>
      view(
        group(
          lathe([[0, -0.75], [0.9, -0.75], [1, -0.68], [1.32, 0.5], [1.2, 0.5], [0.9, -0.6], [0, -0.62]], '#b8733a'),
          row(4, (j) =>
            row(22, (i) => {
              const a = ((i + (j % 2) / 2) / 22) * Math.PI * 2,
                y = -0.52 + j * 0.27,
                r = 1.03 + (y + 0.62) * 0.27;
              return ball(0.17, j % 2 ? '#e8a55c' : '#d18a45', [Math.sin(a) * r, y, Math.cos(a) * r], [1, 0.75, 0.45], [0, a, 0]);
            }),
          ),
          mesh(new THREE.TorusGeometry(1.29, 0.13, 20, 72), '#f0b46c', [0, 0.52, 0], [1, 1, 1], [Math.PI / 2, 0, 0]),
          mesh(new THREE.TorusGeometry(1.22, 0.1, 20, 60, Math.PI), '#d18a45', [0, 0.52, 0], [1, 1.05, 1]),
        ),
        0.42,
        0,
      ),
  };
  function communityTree() {
    return group(rod(0.16, 1, brown, [0, -0.68, 0]), ball(0.73, green, [0, 0.34, 0], [1, 1.32, 1]));
  }
  figures['cover-science'] = () =>
    group(
      at(cast.frog(), -2.34, -0.36, 0.4, 0.96),
      at(figures.basket(), 0.14, -1.05, 0.2, 0.84),
      at(things.mango(), 0.14, -0.41, 0.42, 0.45),
      at(rain(), 0.08, 1.02, 0, 0.73),
      at(day.sun(), 2.79, 1.04, 0, 0.65),
      at(things.flower(), 2.23, -0.65, 0, 0.82),
    );
  figures['iron-ball'] = () => ball(1, '#8195ad');
  figures['iron-ring'] = () => view(group(mesh(new THREE.TorusGeometry(0.85, 0.23, 20, 64), '#859bb7')), 0.5, -0.3);
  figures['iron-nail'] = () => view(group(rod(0.15, 2.1, '#8296ae'), rod(0.48, 0.21, '#9fb0cb', [0, 1, 0]),
    rod(0.01, 0.5, '#8296ae', [0, -1.3, 0], undefined, 0.15)), 0.36, -0.24).rotateZ(0.56);
  figures['cover-grade1-science'] = () => group(
    at(cast.frog(), -2.48, -0.13, 0, 1.14),
    at(figures.magnet().rotateZ(-0.38), -0.35, 0.7, 0, 0.87),
    at(figures.bolt(), 1.58, 0.62, 0.6, 0.46),
    at(figures['iron-ring'](), 2.99, 0.96, 0.25, 0.42),
    at(things.car(), 0.89, -0.96, 0, 0.75),
  );
  return figures;
}
