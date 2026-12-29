// Use the shared toy lights and camera. All samples are shown before the experiment.
export function science({ group, ball, box, rod, eye, smile, things, more, day, cast, mat }) {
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
  const sand = (color, grain) =>
    view(
      group(
        box(2.64, 0.52, 2, 0.19, color),
        row(65, (i) =>
          ball(grain, i % 3 ? color : '#e1ad70', [((i % 13) - 6) * 0.175, 0.26, (Math.floor(i / 13) - 2) * 0.32]),
        ),
      ),
      0.54,
    );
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
      panel(
        '#c38df7',
        0.36,
        row(7, (i) => box(0.076, 0.03, 1.86, 0.012, white, [(i - 3) * 0.34, 0.18, 0])).concat(
          row(5, (i) => box(2.5, 0.034, 0.07, 0.01, white, [0, 0.18, (i - 2) * 0.36])),
        ),
      ),
    sponge: () =>
      panel(
        '#fb9963',
        0.8,
        row(20, (i) => ball(0.13, '#ba5137', [((i % 5) - 2) * 0.48, 0.39, (Math.floor(i / 5) - 1.5) * 0.42], [1, 0.3, 0.9])),
      ),
    plank: () =>
      panel(
        '#db8a44',
        0.56,
        [-1, 0, 1].map((i) => ball(0.3, brown, [i * 0.3, 0.28, i * 0.5], [2.75, 0.04, 0.15])),
      ),
    sheet: () =>
      panel(
        '#17c4ae',
        0.14,
        [-1, 1].map((i) => box(0.08, 0.04, 1.23, 0.02, '#a8fff4', [i * 0.11 + 0.69, 0.07, 0], [0, 0.32, 0])),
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
    sand: () => sand('#f1be79', 0.095),
    soil: () => sand('#7d422c', 0.14),
    clay: () => panel('#bf6245', 0.67),
    cactus: spikes,
    leaf,
    roots,
    seedling,
    stem: () => group(stem(), rod(0.075, 0.83, green, [0.28, 0.17, 0], [0, 0, -0.78])),
    desert: () => group(at(sand('#e7a54e', 0.05), 0, -0.62, 0), at(spikes(), 0.37, 0.33, 0, 0.68)),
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
          rod(0.96, 1.27, '#c67436', [0, 0, 0], undefined, 1.24),
          rod(1.32, 0.2, '#f7aa5a', [0, 0.59, 0]),
          rod(1.1, 0.06, '#773b25', [0, 0.715, 0]),
          row(3, (i) => rod(1 + i * 0.074, 0.085, '#f9b160', [0, -0.48 + i * 0.34, 0])),
        ),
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
  return figures;
}
