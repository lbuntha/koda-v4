import * as THREE from 'three';

// Pictures for Science Explorers (Grade 1): materials, light, sound, living things, earth and weather.
export function explorers({ group, ball, box, rod, mesh, eye, smile, mat, lathe, pet, soft, things, more }) {
  const wood = () => mat('#c98645', { roughness: 0.85, clearcoat: 0 });
  const metal = () => mat('#93a5bd', { roughness: 0.2, metalness: 0.45, clearcoat: 1 });
  const clear = () => mat('#bfeafa', { transparent: true, opacity: 0.55, roughness: 0.05, clearcoat: 1 });
  const green = '#42b65d',
    dark = '#237a45',
    brown = '#8c4930',
    grey = '#97a1b2',
    white = '#fcfaff',
    ink = '#2b3350',
    water = '#3aa5f2',
    red = '#f3415c',
    pink = '#ff8fa8',
    gold = '#f5a338',
    skin = '#c98a5e';
  const row = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
  const view = (o, x = 0.3, y = -0.28, z = 0) => {
    o.rotation.set(x, y, z);
    return o;
  };
  const at = (o, x, y, z = 0, s = 1) => {
    const g = group(o);
    g.position.set(x, y, z);
    g.scale.setScalar(s);
    return g;
  };
  const tube = (points, r, m) =>
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 60, r, 16), m);
  const ring = (r, t, m, p, turn, arc = Math.PI * 2) => mesh(new THREE.TorusGeometry(r, t, 18, 60, arc), m, p, [1, 1, 1], turn);
  const tile = (c) => view(group(box(2.64, 0.4, 2, 0.17, c)), 0.5, -0.25);
  const blade = (h, lean, c = green) => {
    const g = group(ball(1, c, [0, h / 2, 0], [0.13, h / 2, 0.07]));
    g.rotation.z = lean;
    return g;
  };
  const leaf = (s = 1, c = green) =>
    group(ball(0.8 * s, c, [0, 0, 0], [1.4, 0.62, 0.25]), box(1.9 * s, 0.05, 0.06, 0.02, dark, [0, 0, 0.19 * s]));
  const grain = (m) => [-0.3, 0.05, 0.4].map((y) => ring(0.9, 0.018, m, [0, y, 0], [Math.PI / 2, 0, 0]));

  // One shape, three materials.
  const cup = (m) =>
    view(
      group(
        lathe([[0, -0.95], [0.55, -0.95], [0.74, -0.8], [0.82, 0], [0.86, 0.9], [0.8, 0.94], [0.76, 0.86], [0.72, 0], [0.6, -0.74], [0, -0.76]], m, [-0.2, 0, 0]),
        ring(0.42, 0.12, m, [0.72, 0.05, 0]),
      ),
      0.42,
      -0.35,
    );
  const plate = (m) =>
    view(group(lathe([[0, -0.12], [0.7, -0.12], [1.35, 0.14], [1.42, 0.2], [1.3, 0.2], [0.7, -0.02], [0, -0.02]], m)), 0.95, 0);
  const shine = (x = -0.4, y = 0.45, z = 0.86) => box(0.13, 0.55, 0.05, 0.02, white, [x, y, z], [0, 0, -0.5]);
  const made = {
    wood: (o) => o(wood()),
    metal: (o) => o(metal()),
    glass: (o) => o(clear()),
  };
  const out = {};
  for (const m of Object.keys(made)) {
    out['cup-' + m] = () => made[m](cup);
    out['plate-' + m] = () => view(group(made[m]((x) => plate(x)), m === 'wood' && [-0.5, 0, 0.5].map((y) => box(1.7 - Math.abs(y), 0.03, 0.02, 0.008, '#8f5524', [0, y * 0.9, 0.35]))), 0, 0);
  }
  out['ball-wood'] = () => view(group(ball(1, wood()), [-0.45, -0.1, 0.3, 0.62].map((y) => ring(Math.sqrt(1 - y * y) + 0.005, 0.02, '#8f5524', [0, y, 0], [Math.PI / 2, 0, 0]))), 0.5, 0, 0.3);
  out['ball-glass'] = () => group(ball(1, clear()), shine(-0.45, 0.4, 0.8), ball(0.09, white, [-0.62, 0.02, 0.8]));

  const drink = (c) =>
    view(
      group(
        lathe([[0, -1], [0.62, -1], [0.86, 0.95], [0.8, 0.95], [0.58, -0.9], [0, -0.9]], clear()),
        rod(0.69, 1.35, c, [0, -0.27, 0], undefined, 0.88),
      ),
      0.3,
      0,
    );
  const puddle = (c, bits) => view(group(ball(1.25, mat(c, { roughness: 0.1, clearcoat: 1 }), [0, 0, 0], [1, 0.12, 0.72]), ball(0.35, mat(c, { roughness: 0.1 }), [1.2, 0, 0.4], [1, 0.2, 0.8]), bits), 0.55, 0);
  const bar = (c, line) => view(group(box(2.1, 0.62, 1.4, 0.1, c), row(6, (i) => box(0.56, 0.16, 0.54, 0.07, line, [-0.66 + (i % 3) * 0.66, 0.35, i < 3 ? -0.32 : 0.32]))), 0.65, -0.3);
  const softBar = (c, line) => view(group(box(1.9, 0.45, 1.3, 0.2, c), ball(1.2, c, [0, -0.2, 0.1], [1.05, 0.18, 0.75]), ball(0.4, line, [-0.3, 0.2, 0.1], [1.4, 0.3, 1]), ball(0.3, line, [0.5, 0.2, -0.1], [1.4, 0.3, 1])), 0.6, -0.3);

  const flame = (s = 1) => group(ball(0.34 * s, mat('#ff8a1f', { emissive: '#ff7a1a', emissiveIntensity: 0.5 }), [0, 0, 0], [0.8, 1.6, 0.8]), ball(0.18 * s, mat('#ffe2b0', { emissive: '#ffd9a0', emissiveIntensity: 0.6 }), [0, -0.12 * s, 0.22 * s], [0.8, 1.5, 0.6]));
  const plant = (parts) => group(rod(0.075, 2.1, green, [0, -0.25, 0]), [-1, 1].map((d) => at(view(leaf(0.62), 0, 0, d * 0.45), d * 0.55, -0.35 + d * 0.16)), view(group(ball(1.05, brown, [0, -1.35, 0], [1, 0.25, 0.7])), 0.1, 0), parts);
  const fruitTree = (c) => group(rod(0.2, 1.2, brown, [0, -1.1, 0]), ball(1.05, green, [0, 0.3, 0], [1.2, 0.95, 0.9]), ball(0.6, '#4fc46c', [-0.45, 0.7, 0.45]), c);
  const dots = (n, r, make) => row(n, (i) => make(Math.cos(i * 2.4) * r * Math.sqrt((i + 0.5) / n), Math.sin(i * 2.4) * r * 0.8 * Math.sqrt((i + 0.5) / n)));
  const frond = (a, s = 1) => {
    const g = group(ball(0.75 * s, green, [0.7 * s, 0, 0], [1, 0.16, 0.3]));
    g.rotation.z = a;
    return g;
  };
  const palm = (h, s) => group(rod(0.17, h, '#a06a3c', [0, -h / 2, 0], undefined, 0.11), [0.5, 0.05, -0.5, 1.15, Math.PI - 0.5, Math.PI - 0.05, Math.PI + 0.5, Math.PI - 1.15].map((a) => frond(a, s)));
  const rock = (c, extra) => {
    const geo = new THREE.IcosahedronGeometry(1, 3);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i));
      v.multiplyScalar(1 + 0.09 * Math.sin(v.x * 3 + v.y * 2) + 0.07 * Math.sin(v.z * 4 + v.x));
      p.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    return view(group(mesh(geo, mat(c, { roughness: 0.9, clearcoat: 0 }), [0, 0, 0], [1.3, 0.92, 1]), extra), 0.2, -0.2);
  };
  const stripes = (c) => {
    const geo = new THREE.SphereGeometry(1, 72, 72);
    const colors = [];
    const p = geo.attributes.position;
    const [a, b] = c.map((x) => new THREE.Color(x));
    for (let i = 0; i < p.count; i++) {
      const k = Math.sin(p.getY(i) * 12 + Math.sin(p.getX(i) * 2.4) * 0.9) > 0.15 ? a : b;
      colors.push(k.r, k.g, k.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return view(group(mesh(geo, mat('#ffffff', { vertexColors: true, roughness: 0.85, clearcoat: 0 }), [0, 0, 0], [1.35, 0.88, 1])), 0.15, -0.3, 0.12);
  };
  const spots = (c, d) => rock(c, dots(17, 1.05, (x, y) => ball(0.11, d, [x * 1.1, y, Math.sqrt(Math.max(0.05, 1.12 - x * x * 0.85 - y * y))], [1.1, 0.9, 0.4])));
  const dogEars = (c) => [-1, 1].map((s) => ball(0.3, soft(c), [s * 0.82, 0.42, 0.12], [0.62, 1.45, 0.6], [0, 0, s * 0.25]));
  const upEars = (c, h = 0.75) => [-1, 1].map((s) => rod(0.3, h, soft(c), [s * 0.5, 1.2, 0.05], [0, 0, -s * 0.28], 0.03));
  const snout = (c) => [ball(0.3, soft(c), [0, 0.2, 0.76], [1.1, 0.8, 0.7]), ball(0.12, ink, [0, 0.32, 0.98], [1.2, 0.8, 0.7]), smile(0.16, 1.0)];
  const catFace = [ball(0.09, '#ff7f97', [0, 0.32, 0.85], [1.2, 0.8, 0.7]), smile(0.24, 0.84)];
  const blots = (c) => [ball(0.3, soft(c), [-0.42, 0.86, 0.56], [1, 0.8, 0.5]), ball(0.24, soft(c), [0.44, 0.08, 0.68], [1, 0.9, 0.45]), ball(0.26, soft(c), [-0.36, -0.55, 0.46], [1, 1, 0.5]), ball(0.22, soft(c), [0.4, -0.86, 0.4], [1, 1, 0.5])];
  const segment = (n, c, step, r) => row(n, (i) => ball(r, i % 2 ? c[0] : c[1], [-1.1 + i * step, Math.sin(i * 0.95) * 0.17 - 0.1, 0]));
  const wing = (d, c, c2) => [ball(0.8, c, [d * 0.78, 0.5, -0.05], [1, 0.92, 0.12], [0, 0, d * 0.45]), ball(0.55, c2, [d * 0.62, -0.5, -0.05], [1, 1.05, 0.12]), ball(0.23, white, [d * 0.95, 0.62, 0.08], [1, 1, 0.12])];
  const face = (c, more2) => group(ball(1, c, [0, 0, 0], [1, 0.92, 0.87]), eye(-0.34, 0.14, 0.82, 0.12), eye(0.34, 0.14, 0.82, 0.12), more2);
  const flake = (c = '#5cc6ff') => row(3, (i) => box(0.16, 1.5, 0.12, 0.06, c, [0, 0, 0], [0, 0, (i * Math.PI) / 3]));
  const tap = (on) => view(group(rod(0.3, 0.9, metal(), [-0.9, 0.55, 0], [0, 0, Math.PI / 2]), tube([[-0.6, 0.55, 0], [0.2, 0.6, 0], [0.62, 0.42, 0], [0.7, -0.05, 0]], 0.25, metal()), rod(0.1, 0.5, metal(), [-0.2, 0.95, 0]), box(1.05, 0.2, 0.26, 0.09, red, [-0.2, 1.2, 0]), on && rod(0.16, 1.3, mat(water, { roughness: 0.1 }), [0.7, -0.85, 0], undefined, 0.13), on && ball(0.45, mat(water, { roughness: 0.1 }), [0.7, -1.5, 0], [1.3, 0.25, 1])), 0.12, -0.2);

  Object.assign(out, {
    stick: () => view(group(rod(0.13, 3, wood())), 0.1, 0, -0.75),
    juice: () => drink('#ff7d3b'),
    'ice-half': () => group(at(puddle(water), 0, -0.75, 0, 0.95), at(view(group(box(1.25, 1, 1.2, 0.36, mat('#8be2ff', { clearcoat: 1 })), box(0.11, 0.5, 0.05, 0.02, white, [-0.32, 0.1, 0.6])), 0.3, -0.28), 0, 0, 0.3)),
    puddle: () => puddle(water, ball(0.2, white, [-0.5, 0.14, 0.2], [1.5, 0.2, 0.6])),
    chocolate: () => bar('#6b3a22', '#83492c'),
    'chocolate-half': () => softBar('#6b3a22', '#8b5030'),
    'chocolate-melted': () => puddle('#6b3a22', ball(0.24, '#a26a47', [-0.5, 0.14, 0.2], [1.6, 0.2, 0.6])),
    wax: () => view(group(rod(0.62, 1.9, red)), 0.3, 0),
    'wax-half': () => group(at(puddle(red), 0, -0.85, 0, 0.85), at(view(group(rod(0.7, 0.9, red, [0, 0, 0], undefined, 0.5), ball(0.24, red, [0.55, -0.3, 0.3], [1, 1.7, 1])), 0.3, 0), 0, -0.2, 0.2)),
    'wax-melted': () => puddle(red, ball(0.24, '#ff9aa9', [-0.5, 0.14, 0.2], [1.6, 0.2, 0.6])),
    candle: () => group(rod(0.45, 1.6, '#fff6ea', [0, -0.6, 0]), rod(0.04, 0.3, ink, [0, 0.32, 0]), at(flame(1.1), 0, 0.85), ball(0.95, mat('#ffd9a8', { transparent: true, opacity: 0.3, emissive: '#ffb765', emissiveIntensity: 0.4 }), [0, 0.8, -0.6], [1, 1, 0.2])),
    torch: () => { const g = group(rod(0.36, 1.7, '#3f74d8', [0, -0.6, 0]), rod(0.4, 0.5, '#3f74d8', [0, 0.45, 0], undefined, 0.62), rod(0.56, 0.1, mat('#fff1c9', { emissive: '#ffe2a0', emissiveIntensity: 0.6 }), [0, 0.74, 0]), box(0.16, 0.4, 0.12, 0.05, red, [0, -0.3, 0.36]), rod(0.6, 1.2, mat('#ffe3ae', { transparent: true, opacity: 0.42, emissive: '#ffc978', emissiveIntensity: 0.5 }), [0, 1.45, 0], undefined, 1)); return view(g, 0.3, 0, -0.9); },
    firefly: () => group(ball(0.62, ink, [-0.35, 0.1, 0], [1.3, 0.75, 0.75]), ball(0.5, mat('#d9ff8a', { emissive: '#b8f23c', emissiveIntensity: 0.7 }), [0.75, -0.05, 0]), ball(0.85, mat('#dcff9a', { transparent: true, opacity: 0.3, emissive: '#c7f560', emissiveIntensity: 0.5 }), [0.8, -0.05, -0.4], [1, 1, 0.2]), ball(0.42, '#c8574b', [-1.15, 0.1, 0]), eye(-1.3, 0.2, 0.34, 0.09), eye(-1.0, 0.2, 0.36, 0.09), [-1, 1].map((d) => ball(0.62, mat('#dff2ff', { transparent: true, opacity: 0.75 }), [-0.1 + d * 0.25, 0.8, d * 0.1], [0.5, 1, 0.12], [0, 0, -d * 0.45]))),
    mirror: () => view(group(ball(0.9, '#8a5cd8', [0, 0.45, 0], [1, 1.12, 0.12]), ball(0.76, mat('#dff3ff', { roughness: 0.02, clearcoat: 1 }), [0, 0.45, 0.08], [1, 1.12, 0.1]), rod(0.13, 1.1, '#8a5cd8', [0, -1.05, 0]), shine(-0.2, 0.6, 0.18)), 0.1, -0.2),
    guitar: () => view(group(ball(0.92, '#dd8a3e', [0, -0.85, 0], [1, 0.85, 0.25]), ball(0.68, '#dd8a3e', [0, 0.02, 0], [1, 0.85, 0.3]), rod(0.25, 0.05, '#4a2715', [0, -0.35, 0.22], [Math.PI / 2, 0, 0]), box(0.26, 1.9, 0.16, 0.05, '#7a4224', [0, 1.05, 0.12]), box(0.42, 0.5, 0.16, 0.06, '#5c3019', [0, 2.1, 0.1]), box(0.6, 0.12, 0.12, 0.04, '#4a2715', [0, -1.02, 0.25]), [-0.09, 0, 0.09].map((x) => rod(0.014, 3, white, [x, 0.5, 0.29]))), 0, -0.15, -0.35),
    bell: () => view(group(lathe([[0, 0.95], [0.3, 0.92], [0.52, 0.6], [0.62, 0], [0.8, -0.5], [1.05, -0.78], [0.98, -0.84], [0.72, -0.56], [0.5, 0], [0, 0.7]], mat(gold, { roughness: 0.2, metalness: 0.3 })), ball(0.2, '#8c5a1c', [0, -0.92, 0]), ring(0.2, 0.07, '#8c5a1c', [0, 1.1, 0])), 0.12, 0),
    chime: () => view(group(tube([[-0.75, -0.72, 0], [0, 0.72, 0], [0.75, -0.72, 0]].flatMap((p, i) => (i === 1 ? [[-0.1, 0.6, 0], p, [0.1, 0.6, 0]] : [p])), 0.11, metal()), rod(0.11, 1.3, metal(), [-0.1, -0.76, 0], [0, 0, Math.PI / 2]), tube([[0, 0.7, 0], [0.1, 1.1, 0], [0, 1.45, 0]], 0.04, red), rod(0.07, 1.4, '#8c5a1c', [1, 0.15, 0.4], [0, 0, 0.5])), 0.05, -0.1),
    xylophone: () => view(group(['#f3415c', '#ff8a2b', '#37b765', '#2f8fe8', '#8a5cd8'].map((c, i) => box(0.42, 0.14, 1.9 - i * 0.22, 0.06, c, [-1.04 + i * 0.52, 0.2, 0])), [-1, 1].map((d) => box(2.6, 0.18, 0.16, 0.05, wood(), [0, 0, d * 0.45], [0, d * 0.1, 0]))), 0.85, -0.2),
    'band-box': () => view(group(box(2.5, 0.8, 1.6, 0.1, '#2f8fe8'), box(1.9, 0.1, 1.1, 0.05, '#143b6b', [0, 0.38, 0]), row(4, (i) => rod(0.045, 2.6, red, [0, 0.47, -0.45 + i * 0.3], [0, 0, Math.PI / 2]))), 0.6, -0.25),
    gong: () => view(group([-1, 1].map((d) => rod(0.1, 2.9, brown, [d * 1.3, 0, 0])), rod(0.12, 3, brown, [0, 1.4, 0], [0, 0, Math.PI / 2]), [-0.45, 0.45].map((x) => rod(0.03, 0.6, red, [x, 1.1, 0])), rod(0.95, 0.18, mat(gold, { roughness: 0.2, metalness: 0.3 }), [0, 0, 0], [Math.PI / 2, 0, 0]), ball(0.3, mat('#ffc46b', { roughness: 0.2 }), [0, 0, 0.1], [1, 1, 0.5]), ring(0.7, 0.04, '#b9711c', [0, 0, 0.1])), 0.06, -0.2),
    seed: () => view(group(ball(0.85, '#b06a35', [0, 0, 0], [0.72, 1.1, 0.55]), ball(0.2, '#e6b27e', [0, 0.62, 0.32], [1, 1.2, 0.4])), 0, 0, -0.45),
    'plant-young': () => plant(at(view(leaf(0.5), 0, 0, 1.2), 0.1, 0.95)),
    'plant-flower': () => plant([at(group(row(6, (i) => ball(0.27, '#ff6fa5', [Math.cos((i * Math.PI) / 3) * 0.36, Math.sin((i * Math.PI) / 3) * 0.36, 0], [1, 1, 0.4])), ball(0.22, '#ffd9ea', [0, 0, 0.12])), 0, 0.98)]),
    'plant-fruit': () => plant([[-0.42, 0.55], [0.45, 0.3], [0.05, 0.98]].map(([x, y]) => group(ball(0.36, mat('#f0392f', { roughness: 0.2, clearcoat: 1 }), [x, y, 0.28]), ball(0.12, dark, [x, y + 0.34, 0.3], [1.5, 0.5, 1])))),
    'tree-flower': () => fruitTree(dots(13, 1.05, (x, y) => ball(0.14, '#ff9ec4', [x * 1.05, 0.35 + y, 0.92], [1, 1, 0.6]))),
    'tree-mango': () => fruitTree(dots(6, 0.9, (x, y) => ball(0.21, '#ff9a2e', [x * 1.15, 0.2 + y, 0.95], [0.85, 1.25, 0.8]))),
    'mango-seed': () => view(group(ball(0.95, '#e8c79a', [0, 0, 0], [0.62, 1.1, 0.32]), row(5, (i) => tube([[-0.36 + i * 0.18, 0.7, 0.2], [-0.42 + i * 0.21, 0, 0.32], [-0.36 + i * 0.18, -0.7, 0.2]], 0.025, '#b98d57'))), 0, -0.2, -0.4),
    palm: () => palm(2.6, 1),
    'palm-young': () => group(palm(0.3, 0.72), ball(0.7, brown, [0, -0.38, 0], [1.2, 0.28, 0.8])),
    'cactus-young': () => group(ball(0.75, green, [0, 0, 0], [0.9, 1.05, 0.9]), dots(12, 0.65, (x, y) => ball(0.05, white, [x, y, 0.62])), ball(1, '#e7a54e', [0, -0.82, 0], [1.1, 0.24, 0.8])),
    'banana-plant': () => group(rod(0.26, 1.9, '#8fbf52', [0, -0.75, 0], undefined, 0.18), [0.95, 0.25, Math.PI - 0.25, Math.PI - 0.95].map((a) => { const g = group(ball(0.95, green, [0.9, 0, 0], [1, 0.36, 0.14]), box(1.7, 0.05, 0.05, 0.02, dark, [0.9, 0, 0.13])); g.rotation.z = a; g.position.set(0, 0.2, 0); return g; }), at(group(row(5, (i) => ball(0.3, '#d6d43a', [(i - 2) * 0.15, 0, 0.1 * i], [0.32, 1, 0.4], [0, 0, (i - 2) * 0.12]))), 0.35, -0.35, 0.5, 0.9)),
    'banana-young': () => group(rod(0.17, 0.9, '#8fbf52', [0, -0.55, 0], undefined, 0.12), [0.9, Math.PI - 0.9].map((a) => { const g = group(ball(0.62, green, [0.55, 0, 0], [1, 0.42, 0.14]), box(1, 0.04, 0.05, 0.02, dark, [0.55, 0, 0.09])); g.rotation.z = a; g.position.y = -0.15; return g; }), ball(0.7, brown, [0, -1.02, 0], [1.2, 0.28, 0.8])),
    eyes: () => group([-1, 1].map((d) => [ball(0.8, white, [d * 0.86, 0, 0], [1, 0.8, 0.5]), ball(0.4, '#7a4a2a', [d * 0.86, 0, 0.32], [1, 1, 0.3]), ball(0.2, ink, [d * 0.86, 0, 0.45], [1, 1, 0.3]), ball(0.08, white, [d * 0.86 + 0.1, 0.13, 0.52]), tube([[d * 0.86 - 0.7, 0.78, 0], [d * 0.86, 1.05, 0.1], [d * 0.86 + 0.7, 0.78, 0]], 0.09, ink)])),
    ear: () => view(group(ball(1, skin, [0, 0.2, 0], [0.82, 1.15, 0.35]), ball(0.5, skin, [-0.05, -0.92, 0.05], [0.75, 0.9, 0.5]), tube([[-0.35, -0.5, 0.35], [0.25, -0.1, 0.42], [0.45, 0.6, 0.38], [0, 0.98, 0.35], [-0.45, 0.6, 0.35]], 0.12, '#a8673f'), ball(0.2, '#8a4f2f', [-0.2, 0.1, 0.34], [1, 1.4, 0.4])), 0, 0.15),
    nose: () => view(group(ball(0.55, skin, [0, 0.55, 0], [0.7, 1.6, 0.7]), ball(0.62, skin, [0, -0.45, 0.25]), [-1, 1].map((d) => [ball(0.42, skin, [d * 0.55, -0.55, 0.1]), ball(0.16, '#6b3a22', [d * 0.32, -0.86, 0.5], [1.2, 0.7, 0.8])])), 0.05, 0),
    tongue: () => group(ball(1.2, '#a8273f', [0, 0.1, -0.1], [1, 0.72, 0.4]), box(1.6, 0.26, 0.3, 0.1, white, [0, 0.62, 0.22]), ball(0.62, '#ff7f97', [0, -0.45, 0.45], [0.95, 1.05, 0.4]), box(0.05, 0.8, 0.05, 0.02, '#d9506e', [0, -0.4, 0.71])),
    hand: () => view(group(ball(0.72, skin, [0, -0.5, 0], [1, 1.05, 0.4]), row(4, (i) => at(view(group(ball(0.2, skin, [0, 0, 0], [0.95, 3, 0.95])), 0, 0, 0.26 - i * 0.17), -0.52 + i * 0.35, [0.45, 0.68, 0.64, 0.4][i])), at(view(group(ball(0.21, skin, [0, 0, 0], [1, 2.3, 0.95])), 0, 0, -0.95), 0.85, -0.35)), 0, 0),
    lamb: () => group(ball(0.78, '#fffdf6', [0, -0.62, 0], [1.1, 0.9, 0.9]), dots(12, 0.8, (x, y) => ball(0.26, white, [x, -0.62 + y, 0.5])), [-1, 1].map((d) => [rod(0.12, 0.6, '#5a4a48', [d * 0.4, -1.4, 0.2]), ball(0.28, '#e9c9b4', [d * 0.78, 0.45, 0.1], [1.3, 0.5, 0.5], [0, 0, -d * 0.3])]), ball(0.68, '#f6dcc9', [0, 0.38, 0.35]), eye(-0.24, 0.46, 0.96, 0.1), eye(0.24, 0.46, 0.96, 0.1), ball(0.1, '#c9768a', [0, 0.24, 1.02], [1.3, 0.7, 0.6]), row(5, (i) => ball(0.24, white, [-0.4 + i * 0.2, 0.95 + (i % 2) * 0.08, 0.4]))),
    piglet: () => group(ball(0.62, '#ffb3c1', [0, -0.75, -0.1], [1.1, 0.95, 0.9]), face('#ffb3c1', [[-1, 1].map((d) => ball(0.3, '#ff94a8', [d * 0.68, 0.78, 0.15], [0.9, 1, 0.3], [0, 0, -d * 0.5])), ball(0.34, '#ff8098', [0, -0.18, 0.84], [1.2, 0.85, 0.5]), [-1, 1].map((d) => ball(0.08, '#a53b55', [d * 0.13, -0.18, 1.0], [0.8, 1.3, 0.5]))])),
    'pig-grown': () => group(ball(1, '#ff9fb2', [0, -0.95, -0.2], [1.25, 0.95, 0.9]), [-1, 1].map((d) => rod(0.22, 0.6, '#ff8098', [d * 0.6, -1.9, 0.1])), at(face('#ff9fb2', [[-1, 1].map((d) => ball(0.36, '#ff8098', [d * 0.72, 0.8, 0.15], [0.9, 1.1, 0.3], [0, 0, -d * 0.6])), ball(0.38, '#ff7089', [0, -0.18, 0.84], [1.2, 0.85, 0.5]), [-1, 1].map((d) => ball(0.09, '#a53b55', [d * 0.14, -0.18, 1.02], [0.8, 1.3, 0.5]))]), 0, 0.35)),
    cub: () => pet('#efb061', '#fbe3bf', [-1, 1].map((d) => ball(0.25, soft('#b5642a'), [d * 0.62, 1.08, 0.05])), [ball(0.2, soft(white), [-0.13, 0.22, 0.8], [1, 0.8, 0.6]), ball(0.2, soft(white), [0.13, 0.22, 0.8], [1, 0.8, 0.6]), ball(0.1, ink, [0, 0.36, 0.92], [1.2, 0.8, 0.7]), ball(0.18, soft('#d58a3e'), [0, 1.1, 0.35])]),
    turtle: () => view(group(ball(1.1, '#5a9a4a', [0, 0, 0], [1.2, 0.72, 0.9]), dots(7, 0.7, (x, y) => ball(0.25, '#3d7533', [x * 1.2, 0.2 + y * 0.45, 0.82 - Math.abs(x) * 0.25], [1, 0.8, 0.35])), ball(0.42, '#a5cf6a', [-1.5, 0.05, 0.25]), eye(-1.68, 0.16, 0.56, 0.08), eye(-1.38, 0.16, 0.64, 0.08), [-0.75, 0.75].map((x) => ball(0.32, '#a5cf6a', [x, -0.72, 0.4], [1, 0.7, 1]))), 0.12, 0),
    'dog-red': () => pet('#a8502f', '#fff1df', dogEars('#7d3820'), snout('#fff1df')),
    'dog-spots': () => pet('#c98a4b', '#fff1df', dogEars('#8a5528'), [snout('#fff1df'), blots('#5e3517')]),
    'dog-plain': () => pet('#c98a4b', '#fff1df', dogEars('#8a5528'), snout('#fff1df')),
    'dog-ears': () => pet('#c98a4b', '#fff1df', upEars('#8a5528', 0.85), snout('#fff1df')),
    'cat-orange': () => pet('#e8893b', '#ffffff', upEars('#e8893b'), catFace),
    'cat-spots': () => pet('#8f9bb0', '#ffffff', upEars('#8f9bb0'), [catFace, blots('#3f4a63')]),
    'cat-plain': () => pet('#8f9bb0', '#ffffff', upEars('#8f9bb0'), catFace),
    'cat-ears': () => pet('#8f9bb0', '#ffffff', [-1, 1].map((s) => ball(0.32, soft('#8f9bb0'), [s * 0.78, 0.86, 0.1], [1, 0.55, 0.6], [0, 0, -s * 0.5])), catFace),
    'frog-eggs': () => group(dots(15, 1.15, (x, y) => [ball(0.32, mat('#d5f1ff', { transparent: true, opacity: 0.55, roughness: 0.05 }), [x, y, 0]), ball(0.12, ink, [x, y, 0.2])])),
    froglet: () => group(ball(0.7, '#55a356', [-0.35, 0, 0], [1.05, 0.8, 0.8]), [-0.66, -0.1].map((x) => [ball(0.2, '#55a356', [x, 0.55, 0.25]), eye(x, 0.6, 0.42, 0.1)]), ball(0.6, '#75b978', [0.85, 0, -0.05], [1.35, 0.36, 0.3], [0, 0, 0.25]), [-0.75, 0.2].map((x) => tube([[x, -0.4, 0.3], [x - 0.16, -0.75, 0.4], [x - 0.42, -0.85, 0.5]], 0.11, '#3f8b45'))),
    'leaf-egg': () => view(group(leaf(1.35), [[-0.45, 0.12], [-0.1, -0.15], [0.3, 0.12]].map(([x, y]) => ball(0.17, '#fff2cf', [x, y, 0.36], [0.85, 1.2, 0.85]))), 0, 0, 0.3),
    'leaf-holes': () => view(group(leaf(1.35), [[-0.55, 0.1, 0.15], [-0.12, -0.22, 0.21], [0.1, 0.24, 0.13], [0.48, -0.06, 0.18]].map(([x, y, r]) => ball(r, '#f3f8ff', [x, y, 0.3], [1, 1, 0.5]))), 0, 0, 0.3),
    caterpillar: () => group(at(leaf(1.35), 0, -0.62, -0.1), segment(6, ['#8bd04a', '#5fae33'], 0.42, 0.38), ball(0.46, '#ff8a4b', [1.42, 0.2, 0.05]), eye(1.32, 0.3, 0.46, 0.09), eye(1.6, 0.3, 0.43, 0.09), [-1, 1].map((d) => rod(0.03, 0.4, ink, [1.45 + d * 0.15, 0.72, 0], [0, 0, -d * 0.3]))),
    chrysalis: () => group(tube([[-1.3, 1.3, 0], [0, 1.45, 0], [1.3, 1.25, 0]], 0.13, brown), at(leaf(0.6), 1, 1.0, 0.1), rod(0.04, 0.35, brown, [0, 1.25, 0]), ball(0.66, '#79b84c', [0, 0.1, 0], [0.8, 1.55, 0.8]), row(4, (i) => ring(0.5 - Math.abs(i - 1) * 0.06, 0.035, '#4d8a31', [0, 0.55 - i * 0.36, 0], [Math.PI / 2, 0, 0]))),
    butterfly: () => group([-1, 1].map((d) => wing(d, '#ff7d3b', '#8a5cd8')), ball(0.22, ink, [0, 0, 0.1], [0.8, 3.2, 0.8]), [-1, 1].map((d) => tube([[0, 0.65, 0.1], [d * 0.15, 0.95, 0.1], [d * 0.36, 1.12, 0.1]], 0.03, ink))),
    camel: () => group(ball(0.92, '#dba563', [0.1, -0.25, 0], [1.25, 0.72, 0.7]), ball(0.5, '#c98f4c', [0.2, 0.42, 0], [0.9, 1.05, 0.7]), tube([[-0.85, -0.2, 0.1], [-1.35, 0.1, 0.1], [-1.4, 0.95, 0.1]], 0.2, '#dba563'), ball(0.38, '#dba563', [-1.6, 1.08, 0.12], [1.35, 0.85, 0.85]), eye(-1.6, 1.2, 0.42, 0.08), [-0.6, -0.15, 0.55, 0.95].map((x, i) => rod(0.13, 1.25, i % 2 ? '#c98f4c' : '#dba563', [x, -1.2, i % 2 ? -0.2 : 0.25]))),
    monkey: () => face('#8a5530', [ball(0.75, '#f0c79d', [0, -0.15, 0.28], [1, 0.85, 0.8]), eye(-0.3, 0.12, 0.9, 0.12), eye(0.3, 0.12, 0.9, 0.12), [-1, 1].map((d) => [ball(0.4, '#8a5530', [d * 1.05, 0.05, 0]), ball(0.25, '#f0c79d', [d * 1.08, 0.05, 0.22])]), smile(-0.35, 0.86), ball(0.09, '#6b3a22', [0, -0.12, 0.92], [1.4, 0.7, 0.6])]),
    snowfield: () => group(at(tile('#f4faff'), 0, -0.6), [[-0.7, 0.05, 0.5], [0.55, 0.2, 0.75]].map(([x, y, s]) => ball(s, '#e3f3ff', [x, y - 0.25, 0], [1.1, 0.85, 0.7])), at(group(flake()), -0.55, 0.95, 0.3, 0.38), at(group(flake()), 0.7, 1.25, 0.3, 0.3)),
    pond: () => group(at(tile('#7bcf6c'), 0, -0.6), view(group(ball(1, mat(water, { roughness: 0.1 }), [0, 0, 0], [1.05, 0.1, 0.72])), 0.5, 0), [-1.05, -0.85, 0.95].map((x, i) => at(blade(1.2 + i * 0.1, (i - 1) * 0.1, dark), x, -0.3, 0.2)), ball(0.25, green, [0.35, 0.02, 0.45], [1, 0.25, 0.7])),
    lotus: () => group([[0.25, 0.9], [-0.25, 0.9], [0, 1.05]].map(([x, s], i) => ball(0.4 * s, '#ff8fbd', [x * 1.4, 0.3 + (i === 2 ? 0.16 : 0), i * 0.12], [0.62, 1.4, 0.5], [0, 0, -x])), [-1, 1].map((d) => ball(0.42, '#ffb3d2', [d * 0.65, 0.05, 0.2], [0.6, 1.35, 0.5], [0, 0, -d * 0.95])), view(group(ball(1.3, green, [0, -0.5, 0], [1.1, 0.1, 0.75])), 0.35, 0), tube([[0, -0.6, 0], [0.15, -1.2, 0], [0, -1.9, 0]], 0.08, dark)),
    'lily-pad': () => group(view(group(ball(1.4, '#3fae5a', [0, 0, 0], [1.05, 0.07, 0.8]), row(6, (i) => box(1.1, 0.03, 0.035, 0.01, '#237a45', [Math.cos(i * 1.05) * 0.55, 0.1, Math.sin(i * 1.05) * 0.42], [0, -i * 1.05, 0]))), 0.75, 0), at(view(group(ball(1.4, water, [0, 0, 0], [1.25, 0.04, 0.9])), 0.75, 0), 0, -0.22, -0.4)),
    spider: () => group(ball(0.72, '#5a4a78', [0, 0.15, 0]), ball(0.45, '#6e5b92', [0, -0.55, 0.3]), eye(-0.16, -0.48, 0.72, 0.09), eye(0.16, -0.48, 0.72, 0.09), [-1, 1].map((d) => row(4, (i) => tube([[d * 0.45, -0.05 - i * 0.1, 0.1], [d * 1.05, 0.65 - i * 0.42, 0.1], [d * 1.5, 0.1 - i * 0.42, 0.1]], 0.055, '#453862')))),
    worm: () => group(tube([[-1.3, -0.2, 0], [-0.7, 0.35, 0], [0, -0.1, 0], [0.65, 0.3, 0], [1.2, -0.05, 0]], 0.25, '#e58b86'), ball(0.27, '#e58b86', [1.25, -0.08, 0]), ball(0.24, '#d3706c', [-1.3, -0.2, 0]), eye(1.3, 0.05, 0.24, 0.07), ball(0.3, '#d3706c', [0, -0.08, 0], [0.8, 1, 1])),
    hive: () => group(row(5, (i) => ball([0.6, 0.88, 1, 0.92, 0.66][i], i % 2 ? '#d8932f' : '#eba941', [0, 0.95 - i * 0.44, 0], [1, 0.36, 1])), ball(0.24, '#4a2715', [0, -0.35, 0.9], [1, 1, 0.3]), rod(0.12, 0.5, brown, [0, 1.35, 0])),
    burrow: () => group(ball(1.35, '#a5693f', [0, -0.75, 0], [1.1, 1, 0.6]), ball(0.62, '#2b1710', [0, -0.98, 0.72], [1, 1.15, 0.2]), row(11, (i) => at(blade(0.5 + (i % 3) * 0.16, (5 - i) * 0.12, i % 2 ? green : '#6fd06a'), -1.0 + i * 0.2, 0.5 - Math.abs(5 - i) * 0.11, 0)), box(3.3, 1.05, 1.1, 0.25, '#79c45c', [0, -1.62, 0.75])),
    anthill: () => group(mesh(new THREE.ConeGeometry(1.35, 1.7, 48), soft('#b8733a'), [0, -0.4, 0]), ball(0.32, '#b8733a', [0, 0.42, 0], [1, 0.6, 1]), ball(0.2, '#3a1f12', [0, 0.55, 0.14], [1, 0.5, 0.8]), [[-0.4, -0.3, 0.75], [0.35, -0.65, 0.98], [0.75, -0.95, 0.85]].map(([x, y, z]) => [ball(0.1, ink, [x, y, z]), ball(0.075, ink, [x + 0.14, y + 0.05, z]), ball(0.12, ink, [x - 0.17, y - 0.03, z])])),
    grass: () => group(row(11, (i) => at(blade(1.5 + Math.sin(i * 2.1) * 0.45, (5 - i) * 0.09, i % 2 ? green : '#6fd06a'), -1 + i * 0.2, -0.9, (i % 3) * 0.12)), ball(1.25, brown, [0, -0.95, 0], [1.05, 0.2, 0.6])),
    'rock-red-stripes': () => stripes(['#c4583d', '#f0c9a8']),
    'rock-grey-stripes': () => stripes(['#6f7a8f', '#dfe5ee']),
    'rock-grey-spots': () => spots('#aeb6c4', '#4c566b'),
    'rock-pink-spots': () => spots('#e5a69b', '#8a4742'),
    'rock-smooth-black': () => view(group(ball(1, mat('#3a4152', { roughness: 0.15, clearcoat: 1 }), [0, 0, 0], [1.35, 0.7, 1])), 0.2, -0.2, 0.08),
    'rock-smooth-white': () => view(group(ball(1, mat('#f1ede6', { roughness: 0.2, clearcoat: 1 }), [0, 0, 0], [1.25, 0.78, 1])), 0.2, -0.2, -0.1),
    'rock-purple-crystal': () => group(row(7, (i) => { const g = group(rod(0.24, 1.2, mat('#a26bea', { roughness: 0.1, clearcoat: 1 }), [0, 0.5, 0]), mesh(new THREE.ConeGeometry(0.24, 0.42, 6), mat('#c49af5', { roughness: 0.1, clearcoat: 1 }), [0, 1.3, 0])); g.rotation.z = (3 - i) * 0.27; g.position.set((i - 3) * 0.14, -0.6, (i % 3) * 0.16); g.scale.setScalar(i % 2 ? 0.78 : 1); return g; }), ball(1.05, '#7c7589', [0, -0.8, 0], [1.1, 0.4, 0.75])),
    'rock-clear-crystal': () => group(row(6, (i) => { const g = group(rod(0.25, 1.1, mat('#c8f0ff', { roughness: 0.05, clearcoat: 1 }), [0, 0.5, 0]), mesh(new THREE.ConeGeometry(0.25, 0.45, 6), mat('#eefaff', { roughness: 0.05 }), [0, 1.26, 0])); g.rotation.z = (2.5 - i) * 0.31; g.position.set((i - 2.5) * 0.18, -0.6, (i % 2) * 0.2); g.scale.setScalar(i % 2 ? 1 : 0.76); return g; }), ball(1.05, '#8f98a8', [0, -0.8, 0], [1.1, 0.4, 0.75])),
    wool: () => group(ball(1.05, '#ff7fa3'), row(6, (i) => ring(1.03, 0.05, i % 2 ? '#e0567f' : '#ffa3bd', [0, 0, 0], [i * 0.5, i * 0.62, 0])), tube([[0.6, -0.85, 0.2], [1.2, -1.15, 0.2], [1.7, -0.85, 0.2]], 0.06, '#ff7fa3')),
    cow: () => group(ball(0.75, white, [0, -0.85, -0.15], [1.2, 0.95, 0.9]), ball(0.34, ink, [0.5, -0.75, 0.42], [1, 1.1, 0.4]), face(white, [ball(0.4, ink, [-0.42, 0.42, 0.58], [1, 1, 0.45]), eye(-0.34, 0.14, 0.86, 0.12), [-1, 1].map((d) => [ball(0.3, white, [d * 1.08, 0.35, 0], [1.3, 0.6, 0.4]), rod(0.12, 0.42, '#d9c39a', [d * 0.45, 0.98, 0], [0, 0, -d * 0.3], 0.04)]), ball(0.52, '#ffb3b8', [0, -0.42, 0.66], [1.15, 0.72, 0.6]), [-1, 1].map((d) => ball(0.08, '#a5535f', [d * 0.2, -0.38, 0.97]))])),
    wheat: () => view(group([-1, 0, 1].map((k) => { const g = group(rod(0.05, 2.4, '#c99a3d', [0, -0.5, 0]), row(5, (i) => [-1, 1].map((d) => ball(0.19, '#e6b04b', [d * 0.16, 0.25 + i * 0.26, 0], [0.7, 1.3, 0.7], [0, 0, -d * 0.4]))), ball(0.18, '#e6b04b', [0, 1.6, 0], [0.7, 1.4, 0.7])); g.rotation.z = -k * 0.24; g.position.x = k * 0.32; return g; })), 0, 0),
    flour: () => view(group(box(1.7, 2, 1, 0.24, '#f2e6d2'), box(1.72, 0.7, 1.02, 0.1, '#2f8fe8', [0, -0.1, 0]), ball(0.72, white, [0, 1, 0], [1, 0.5, 0.6]), ball(0.28, '#e6b04b', [0, -0.1, 0.52], [0.7, 1, 0.2])), 0.25, -0.25),
    'bag-plastic': () => view(group(box(1.7, 1.9, 0.5, 0.2, mat('#dff6ff', { transparent: true, opacity: 0.75, roughness: 0.1, clearcoat: 1 }), [0, -0.35, 0]), [-1, 1].map((d) => ring(0.32, 0.09, mat('#c9ecfa', { roughness: 0.1 }), [d * 0.42, 0.72, 0], [0, 0, 0], Math.PI)), box(0.8, 0.12, 0.05, 0.02, '#4aa8e8', [0, -0.3, 0.27]), box(0.8, 0.12, 0.05, 0.02, '#4aa8e8', [0, -0.55, 0.27])), 0.1, -0.2),
    bottle: () => view(group(lathe([[0, -1.3], [0.55, -1.3], [0.6, -1.15], [0.6, 0.2], [0.26, 0.8], [0.26, 1.05], [0, 1.05]], mat('#8bdcff', { transparent: true, opacity: 0.7, roughness: 0.05, clearcoat: 1 })), rod(0.3, 0.28, '#2f8fe8', [0, 1.15, 0]), rod(0.615, 0.5, '#2f8fe8', [0, -0.45, 0])), 0.2, 0),
    'bottle-flat': () => view(group(lathe([[0, -0.75], [0.62, -0.75], [0.42, -0.5], [0.66, -0.3], [0.4, -0.05], [0.6, 0.15], [0.26, 0.45], [0.26, 0.65], [0, 0.65]], mat('#8bdcff', { transparent: true, opacity: 0.8, roughness: 0.05, clearcoat: 1 })), rod(0.3, 0.24, '#2f8fe8', [0, 0.74, 0])), 0.2, 0, -0.9),
    'can-flat': () => view(group(rod(0.8, 0.16, metal(), [0, 0.42, 0]), rod(0.62, 0.35, red, [0.1, 0.17, 0], [0, 0, 0.18]), rod(0.7, 0.3, red, [-0.05, -0.1, 0], [0, 0, -0.16]), rod(0.8, 0.16, metal(), [0, -0.35, 0]), ring(0.2, 0.05, '#6f8199', [0, 0.52, 0.1], [Math.PI / 2, 0, 0])), 0.55, 0),
    'paper-torn': () => view(group([-1, 1].map((d) => at(view(group(box(1.05, 2.1, 0.06, 0.02, '#ffffff'), row(4, (i) => box(0.72, 0.06, 0.03, 0.01, '#9cc4ea', [0, 0.6 - i * 0.4, 0.04])), row(6, (i) => mesh(new THREE.ConeGeometry(0.17, 0.22, 3), '#ffffff', [-d * 0.55, 0.85 - i * 0.34, 0], [1, 1, 0.2], [0, 0, (d * Math.PI) / 2]))), 0, 0, -d * 0.14), d * 0.78, 0))), 0.1, -0.15),
    peel: () => group([0.35, 1.5, 2.8].map((a) => { const g = group(ball(0.85, '#f0cd3a', [0.72, -0.08, 0], [1, 0.27, 0.32], [0, 0, -0.25]), ball(0.7, '#fff3c4', [0.72, 0.02, 0.12], [1, 0.16, 0.24], [0, 0, -0.25])); g.rotation.z = a; return g; }), rod(0.13, 0.4, '#8a6a2a', [0, 0.05, 0.25], [0.6, 0, 0])),
    'tap-on': () => tap(true),
    'tap-off': () => tap(false),
// Grade 1 English.
    corn: () => view(group(ball(0.62, '#f2b632', [0, 0.35, 0], [0.9, 2.1, 0.9]), row(8, (k) => row(6, (i) => ball(0.12, k % 2 ? '#f7c750' : '#eda92a', [(i - 2.5) * 0.2, 1.3 - k * 0.27, 0.52 - Math.abs(i - 2.5) * 0.1 - Math.max(0, 0.5 - k) * 0.2]))), [-1, 1].map((d) => ball(0.62, green, [d * 0.42, -0.65, 0.12], [0.62, 1.7, 0.5], [0, 0, -d * 0.24])), ball(0.45, dark, [0, -1, 0.3], [0.9, 1.2, 0.6])), 0.1, 0, -0.3),
    fork: () => view(group(box(0.3, 1.7, 0.16, 0.08, metal(), [0, -0.85, 0]), box(0.92, 0.42, 0.16, 0.08, metal(), [0, 0.2, 0]), row(4, (i) => box(0.14, 1, 0.14, 0.06, metal(), [-0.38 + i * 0.253, 0.75, 0]))), 0.1, -0.2, -0.45),
    coin: () => view(group(rod(1.15, 0.22, mat('#d98c3a', { metalness: 0.35, roughness: 0.25, clearcoat: 1 }), [0, 0, 0], [Math.PI / 2, 0, 0]), ring(1, 0.07, '#f2b56b', [0, 0, 0.12]), row(5, (i) => ball(0.27, '#f2b56b', [Math.sin((i * Math.PI * 2) / 5) * 0.36, Math.cos((i * Math.PI * 2) / 5) * 0.36, 0.13], [1, 1, 0.25])), ball(0.2, '#d98c3a', [0, 0, 0.2], [1, 1, 0.3])), 0.1, -0.45),
    crown: () => view(group(rod(1.12, 0.5, mat('#e79a2e', { metalness: 0.3, roughness: 0.25, clearcoat: 1 }), [0, -0.5, 0]), row(8, (i) => { const a = (i * Math.PI) / 4; return [mesh(new THREE.ConeGeometry(0.42, 1.1, 24), mat('#f0a83d', { metalness: 0.3, roughness: 0.25, clearcoat: 1 }), [Math.sin(a) * 0.92, 0.2, Math.cos(a) * 0.92]), ball(0.15, i % 2 ? red : '#3aa5f2', [Math.sin(a) * 0.92, 0.82, Math.cos(a) * 0.92])]; }), row(5, (i) => ball(0.14, ['#8a5cd8', red, '#3aa5f2', red, '#8a5cd8'][i], [Math.sin((i - 2) * 0.5) * 1.12, -0.5, Math.cos((i - 2) * 0.5) * 1.12]))), 0.28, 0.1),
    owl: () => group(ball(1, '#8f6242', [0, -0.35, 0], [0.98, 1.2, 0.85]), ball(0.68, '#e8cfae', [0, -0.62, 0.42], [0.95, 1.1, 0.7]), [-1, 1].map((d) => [ball(0.42, white, [d * 0.4, 0.38, 0.6], [1, 1, 0.5]), eye(d * 0.38, 0.38, 0.84, 0.19), mesh(new THREE.ConeGeometry(0.24, 0.5, 24), soft('#6f4a30'), [d * 0.62, 0.95, 0.1], [1, 1, 0.7], [0, 0, -d * 0.4]), ball(0.45, '#6f4a30', [d * 0.95, -0.45, 0.05], [0.5, 1.6, 0.9], [0, 0, d * 0.12]), ball(0.2, gold, [d * 0.35, -1.55, 0.35], [1.2, 0.5, 1.2])]), mesh(new THREE.ConeGeometry(0.15, 0.36, 24), mat(gold), [0, 0.12, 0.95], [1, 1, 1], [2.5, 0, 0])),
    mouse: () => group(ball(0.62, '#9aa3b5', [0, -0.85, -0.05], [1, 1.05, 0.9]), ball(0.4, '#e6e9f0', [0, -0.85, 0.28], [0.9, 1.1, 0.7]), at(face('#9aa3b5', [[-1, 1].map((d) => [ball(0.52, '#9aa3b5', [d * 0.88, 0.82, -0.1], [1, 1, 0.35]), ball(0.36, '#ffb3c4', [d * 0.88, 0.82, 0.08], [1, 1, 0.3])]), ball(0.34, '#e6e9f0', [0, -0.24, 0.76], [1.2, 0.8, 0.6]), ball(0.12, '#ff7f97', [0, -0.12, 1])]), 0, 0.3, 0.1, 0.86), tube([[0.5, -1.2, -0.1], [1.15, -1.3, 0], [1.4, -0.8, 0], [1.75, -0.7, 0]], 0.075, '#ffb3c4')),
    horse: () => group(ball(0.95, '#a9683a', [0.35, -0.35, 0], [1.25, 0.8, 0.75]), [-0.4, 0, 0.8, 1.15].map((x, i) => [rod(0.17, 1.1, i % 2 ? '#8d532b' : '#a9683a', [x, -1.3, i % 2 ? -0.2 : 0.28]), rod(0.19, 0.22, ink, [x, -1.85, i % 2 ? -0.2 : 0.28])]), tube([[-0.45, -0.1, 0.1], [-0.85, 0.5, 0.1], [-0.95, 1.05, 0.12]], 0.36, '#a9683a'), ball(0.42, '#a9683a', [-1.2, 1.12, 0.15], [1.45, 0.88, 0.9], [0, 0, 0.35]), ball(0.28, '#e2bd97', [-1.62, 0.96, 0.18], [1, 0.9, 1]), eye(-1.2, 1.28, 0.5, 0.09), mesh(new THREE.ConeGeometry(0.14, 0.4, 20), soft('#a9683a'), [-0.88, 1.6, 0.15]), row(6, (i) => ball(0.24, '#4a2a18', [-0.68 + i * 0.07, 1.45 - i * 0.28, 0.02], [0.9, 1, 1.1])), tube([[1.45, -0.05, 0], [1.85, -0.3, 0], [1.8, -1.1, 0]], 0.17, '#4a2a18')),
    snail: () => group(ball(0.4, '#e3b58c', [0.15, -0.85, 0], [3.3, 0.7, 1.1]), ball(0.42, '#e3b58c', [-1.2, -0.4, 0.05], [0.9, 1.3, 0.9]), [-0.16, 0.16].map((d) => [rod(0.05, 0.5, '#e3b58c', [-1.25 + d, 0.28, 0.1], [0, 0, -d]), eye(-1.25 + d * 1.5, 0.55, 0.14, 0.11)]), ball(0.95, '#c26bb0', [0.3, 0.02, 0], [1, 1, 0.62]), ring(0.68, 0.12, '#8f4a9b', [0.3, 0.02, 0.48]), ring(0.36, 0.11, '#8f4a9b', [0.3, 0.02, 0.58]), ball(0.14, '#8f4a9b', [0.3, 0.02, 0.62])),
    train: () => view(group(box(2.9, 0.3, 1.1, 0.1, ink, [0, -0.72, 0]), rod(0.52, 1.6, '#2f8fe8', [-0.55, -0.1, 0], [0, 0, Math.PI / 2]), box(1.05, 1.5, 1.12, 0.14, red, [0.85, 0.12, 0]), box(1.3, 0.2, 1.3, 0.09, ink, [0.85, 0.95, 0]), box(0.55, 0.5, 1.16, 0.08, mat('#bfe6fb', { roughness: 0.08 }), [0.85, 0.35, 0]), rod(0.17, 0.6, ink, [-0.95, 0.62, 0], undefined, 0.26), [-1, 0, 1].map((x) => [rod(0.36, 0.2, gold, [x, -0.85, 0.6], [Math.PI / 2, 0, 0]), rod(0.13, 0.24, ink, [x, -0.85, 0.62], [Math.PI / 2, 0, 0])]), [[-0.8, 1.2, 0.22], [-0.5, 1.5, 0.3]].map(([x, y, r]) => ball(r, white, [x, y, 0])), ball(0.17, white, [-1.38, -0.1, 0])), 0.2, 0.38),
    teapot: () => view(group(ball(0.98, '#2ea59b', [0, -0.15, 0], [1.08, 0.9, 1]), rod(0.52, 0.14, '#23837b', [0, 0.72, 0]), ball(0.5, '#2ea59b', [0, 0.75, 0], [1, 0.4, 1]), ball(0.15, gold, [0, 1.02, 0]), tube([[-0.85, -0.3, 0], [-1.3, 0, 0], [-1.55, 0.6, 0]], 0.17, '#2ea59b'), ring(0.5, 0.12, '#23837b', [1.1, -0.05, 0]), row(5, (i) => ball(0.13, white, [Math.sin((i - 2) * 0.45) * 1.02, -0.1, Math.cos((i - 2) * 0.45) * 0.98]))), 0.25, 0),
    whale: () => group(ball(1.1, '#3f86cf', [-0.15, -0.2, 0], [1.4, 0.82, 0.85]), ball(0.95, '#dcebfa', [-0.35, -0.5, 0.18], [1.3, 0.62, 0.8]), tube([[1.1, -0.1, 0], [1.6, 0.15, 0], [1.75, 0.6, 0]], 0.24, '#3f86cf'), [-1, 1].map((d) => ball(0.42, '#3f86cf', [1.78 + d * 0.32, 0.85, 0], [1.1, 0.45, 0.5], [0, 0, d * 0.5])), eye(-1.05, -0.02, 0.76, 0.12), ball(0.38, '#2f6db3', [0.1, -0.75, 0.85], [0.7, 1.1, 0.3], [0, 0, -0.5]), [-1, 1].map((d) => tube([[-0.35, 0.7, 0], [-0.35, 1.15, 0], [-0.35 + d * 0.4, 1.35, 0], [-0.35 + d * 0.6, 1.1, 0]], 0.09, mat(water, { roughness: 0.1 })))),
    hail: () => group(at(more.cloud(), 0, 0.6, 0, 0.87), [[-0.8, -0.55], [0, -0.75], [0.8, -0.5], [-0.42, -1.2], [0.45, -1.25]].map(([x, y]) => ball(0.23, mat('#e8f6ff', { roughness: 0.1, clearcoat: 1 }), [x, y, 0]))),
    snowflake: () => group(flake(), row(6, (i) => box(0.1, 0.36, 0.1, 0.04, '#5cc6ff', [Math.cos((i * Math.PI) / 3 + 0.52) * 0.52, Math.sin((i * Math.PI) / 3 + 0.52) * 0.52, 0], [0, 0, (i * Math.PI) / 3 + 0.52]))),
  });
  return out;
}
