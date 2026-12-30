// Small play figures and landscape tiles for picture maps and community stories.
import * as THREE from 'three';

export function community({ group, ball, box, rod, eye, things, more, slab, starShape, mat, lathe, mesh }) {
  const cream = '#fff6dc',
    coral = '#fa5143',
    blue = '#217dc9',
    gold = '#ffb933',
    green = '#73c948',
    wood = '#924630';
  function view(o, x = 0.22, y = -0.25) {
    o.rotation.set(x, y, 0);
    return o;
  }
  const place = (o, x, y, z, s) => {
    const g = group(o);
    g.position.set(x, y, z);
    g.scale.setScalar(s);
    return g;
  };
  const loaf = () =>
    group(
      ball(0.6, '#ee9132', [0, 0, 0], [1.8, 0.84, 1]),
      [-0.5, 0, 0.5].map((x) => box(0.12, 0.18, 0.84, 0.06, cream, [x, 0.37, 0.06], [0, 0.34, 0])),
    );
  const person = (shirt, hat, skin, item) =>
    view(
      group(
        ball(0.68, shirt, [0, -0.72, 0], [1, 1, 0.72]),
        ball(0.82, skin, [0, 0.28, 0], [1, 0.94, 0.9]),
        ball(0.83, '#442335', [0, 0.52, -0.11], [1, 0.86, 0.88]),
        [-1, 1].map((d) => [
          eye(0.29 * d, 0.29, 0.67, 0.105),
          ball(0.13, '#fe927d', [d * 0.49, 0.09, 0.55], [1, 0.55, 0.45]),
          ball(0.2, skin, [d * 0.52, -0.78, 0.47]),
        ]),
        ball(0.093, '#5a2633', [0, 0.02, 0.694], [1, 0.72, 0.4]),
        hat,
        place(item, 0, -0.84, 0.72, 0.38),
      ),
      0.08,
      -0.12,
    );
  const house = (roof, sign) =>
    view(
      group(
        box(2.6, 1.8, 1.6, 0.12, cream),
        box(2.92, 0.38, 1.96, 0.13, roof, [0, 0.93, 0]),
        box(0.68, 1, 0.16, 0.07, wood, [0, -0.4, 0.81]),
        [-1, 1].map((d) => box(0.55, 0.67, 0.16, 0.07, '#61c8f3', [d * 0.86, -0.1, 0.81])),
        place(sign, 0, 0.9, 1, 0.43),
      ),
    );
  const stall = () =>
    view(
      group(
        box(2.9, 0.92, 1.5, 0.1, gold, [0, -0.7, 0]),
        [-1, 1].map((d) => box(0.13, 2, 0.13, 0.05, wood, [d * 1.24, 0, 0])),
        Array.from({ length: 7 }, (_, i) =>
          box(0.45, 0.41, 1.95, 0.12, i % 2 ? cream : coral, [(i - 3) * 0.44, 0.98, 0], [0.2, 0, 0]),
        ),
        [-1, 0, 1].map((d) => place(things.mango(), d * 0.75, 0.02, 0.28, 0.28)),
      ),
    );
  const tower = (x, h, c) =>
    group(
      box(1, h, 1, 0.09, c, [x, h / 2, 0]),
      Array.from({ length: Math.floor(h / 0.52) }, (_, i) => box(0.7, 0.23, 0.1, 0.03, cream, [x, 0.28 + i * 0.52, 0.51])),
    );
  const land = (...parts) => view(group(box(3, 0.38, 2.7, 0.16, green, [0, -0.2, 0]), ...parts), 0.54, -0.18);
  const peaks = () =>
    group(rod(1.33, 2.4, '#9170b6', [0, 1.2, 0], undefined, 0.04), rod(0.48, 0.86, cream, [0, 2, 0], undefined, 0.04));
  const shrine = (color) =>
    group(
      box(3, 0.42, 0.7, 0.08, color),
      [-1, 0, 1].map((d) =>
        Array.from({ length: 6 }, (_, i) =>
          box(0.89 - i * 0.125, 0.3, 0.6, 0.09, color, [d * 0.93, 0.28 + i * (d ? 0.23 : 0.31), 0]),
        ),
      ),
    );
  const heart = () => {
    const face = new THREE.Shape();
    face.moveTo(0, -1);
    face.bezierCurveTo(-1.5, 0, -1.15, 1.05, -0.55, 1.05);
    face.bezierCurveTo(-0.2, 1.05, 0, 0.8, 0, 0.55);
    face.bezierCurveTo(0, 0.8, 0.2, 1.05, 0.55, 1.05);
    face.bezierCurveTo(1.15, 1.05, 1.5, 0, 0, -1);
    return slab(face, 0.35, mat('#ef4668'), [0, 0, -0.17], 0.14);
  };
  const flame = () =>
    group(
      lathe([[0, -1], [0.6, -0.92], [0.92, -0.4], [0.72, 0.25], [0.3, 0.85], [0, 1.5]], mat('#fa5a2a')),
      lathe([[0, -0.9], [0.36, -0.82], [0.55, -0.45], [0.38, 0], [0, 0.7]], mat('#ffa13a'), [0, -0.08, 0.5]),
    );
  // A plain cottage: `lift` stands it on legs or floats.
  const cottage = (roof, wall) =>
    group(
      box(2, 1.3, 1.5, 0.08, wall),
      [-1, 1].map((d) => box(1.5, 0.16, 1.9, 0.06, roof, [d * 0.58, 1, 0], [0, 0, -d * 0.62])),
      box(0.5, 0.85, 0.12, 0.05, wood, [-0.4, -0.2, 0.76]),
      box(0.5, 0.45, 0.12, 0.05, '#61c8f3', [0.45, 0.05, 0.76]),
    );
  const helmet = (color, badge) =>
    group(
      ball(0.86, color, [0, 0.72, -0.05], [1, 0.72, 0.96]),
      rod(1.08, 0.12, color, [0, 0.68, 0]),
      place(badge, 0, 1.02, 0.74, 0.24),
    );
  const figures = {
    bread: () => view(loaf(), 0.44),
    baker: () =>
      person(
        coral,
        group(
          rod(0.69, 0.36, cream, [0, 1, 0]),
          [-1, 0, 1].map((d) => ball(0.46, cream, [d * 0.47, 1.29, 0])),
        ),
        '#ad603b',
        loaf(),
      ),
    teacher: () => person('#8345c7', ball(0.38, '#442335', [0.52, 1, -0.26]), '#eeaa73', things.book()),
    farmer: () =>
      person(
        '#199467',
        group(rod(1.1, 0.12, gold, [0, 1, 0]), rod(0.66, 0.45, gold, [0, 1.24, 0], undefined, 0.46)),
        '#935133',
        things.mango(),
      ),
    driver: () =>
      person(
        blue,
        group(rod(0.75, 0.38, blue, [0, 1, 0]), box(1.28, 0.12, 0.72, 0.1, blue, [0, 0.9, 0.48])),
        '#ffc593',
        things.car(),
      ),
// Grade 1 English.
    girl: () => person('#8a5cd8', [[-1, 1].map((d) => [ball(0.34, '#442335', [d * 0.92, 0.3, -0.08], [0.8, 1.3, 0.8]), ball(0.13, coral, [d * 0.8, 0.62, 0.05])])], '#e9b27c', group()),
    boy: () => person('#2f9e6b', ball(0.42, '#442335', [0.1, 1.06, 0.18], [1.5, 0.5, 1], [0, 0, 0.12]), '#d99a63', group()),
    nurse: () => person('#4fb7d8', [box(0.95, 0.34, 0.5, 0.12, cream, [0, 1.2, 0.2]), box(0.24, 0.08, 0.06, 0.02, '#e5392e', [0, 1.2, 0.47]), box(0.08, 0.24, 0.06, 0.02, '#e5392e', [0, 1.2, 0.47])], '#eeaa73', things.heart ? things.heart() : group()),
    house: () => view(group(box(2.2, 1.7, 1.6, 0.1, cream, [0, -0.45, 0]), [-1, 1].map((d) => box(1.75, 0.2, 2, 0.08, coral, [d * 0.66, 0.92, 0], [0, 0, -d * 0.72])), mesh(new THREE.CylinderGeometry(0.02, 1.15, 1, 4), mat(cream), [0, 0.78, 0], [1, 1, 0.98], [0, Math.PI / 4, 0]), box(0.6, 1, 0.16, 0.07, wood, [0, -0.78, 0.8]), [-1, 1].map((d) => box(0.44, 0.48, 0.16, 0.06, '#61c8f3', [d * 0.72, -0.3, 0.8]))), 0.16, -0.35),
    garden: () => land([-0.8, 0.1, 0.95].map((x, i) => place(things.flower(), x, 0.62, i === 1 ? 0.65 : -0.35, 0.48)), [-1.25, -0.75, -0.25, 0.25, 0.75, 1.25].map((x) => box(0.2, 0.75, 0.1, 0.04, cream, [x, 0.35, -1.1])), box(2.9, 0.12, 0.08, 0.03, cream, [0, 0.4, -1.05])),
    doctor: () =>
      person(
        '#f4f7fb',
        group(rod(0.72, 0.4, '#f4f7fb', [0, 1.02, 0]), place(heart(), 0, 1.06, 0.74, 0.2)),
        '#c98556',
        heart(),
      ),
    firefighter: () => person('#e5392e', helmet('#e5392e', slab(starShape(1), 0.2, mat(cream))), '#eeaa73', flame()),
    police: () =>
      person(
        '#22345f',
        group(
          rod(0.76, 0.36, '#22345f', [0, 1, 0], undefined, 0.98),
          box(1.2, 0.12, 0.62, 0.1, '#161f3a', [0, 0.86, 0.5]),
          place(slab(starShape(1), 0.2, mat('#dfe6f2')), 0, 1.03, 0.86, 0.24),
        ),
        '#935133',
        slab(starShape(1), 0.2, mat('#dfe6f2')),
      ),
    heart: () => view(heart(), 0.1),
    fire: () => view(flame(), 0.1),
    hospital: () => house('#38b2ac', heart()),
    'fire-station': () => house('#e5392e', flame()),
    'home-float': () =>
      view(
        group(
          box(3.3, 0.3, 2.7, 0.14, '#26baff', [0, -1.35, 0]),
          [-1, 0, 1].map((d) => rod(0.27, 2, blue, [d * 0.85, -1, 0], [Math.PI / 2, 0, 0])),
          box(2.7, 0.16, 2, 0.05, wood, [0, -0.68, 0]),
          place(cottage(coral, cream), 0, 0.02, -0.1, 1),
        ),
        0.3,
        -0.35,
      ),
    'home-stilts': () =>
      view(
        group(
          [-1, 1].map((x) => [-1, 1].map((z) => rod(0.1, 1.6, wood, [x * 0.9, -1.3, z * 0.6]))),
          box(2.6, 0.16, 1.9, 0.05, wood, [0, -0.5, 0]),
          [0, 1, 2, 3].map((i) => box(0.6, 0.09, 0.12, 0.03, wood, [-0.4, -0.8 - i * 0.36, 1.05 + i * 0.12])),
          [-1, 1].map((d) => box(0.09, 1.7, 0.1, 0.03, wood, [-0.4 + d * 0.32, -1.25, 1.2], [-0.32, 0, 0])),
          place(cottage('#8a5a3c', '#e8b778'), 0, 0.2, -0.1, 1),
        ),
        0.12,
        -0.35,
      ),
    'home-tent': () =>
      view(
        group(
          box(3.1, 0.14, 2.6, 0.07, green, [0, -1.1, 0]),
          mesh(new THREE.ConeGeometry(1.75, 2.5, 4), '#f0713a', [0, 0.2, 0], [1, 1, 0.85], [0, Math.PI / 4, 0]),
          mesh(new THREE.ConeGeometry(0.62, 1.7, 3), '#5b2f4e', [0, -0.2, 0.62], [1, 1, 0.7], [-0.36, 0, 0]),
        ),
        0.16,
        -0.35,
      ),
    'flower-wilted': () =>
      view(
        group(
          mesh(
            new THREE.TubeGeometry(
              new THREE.CatmullRomCurve3([[-0.35, -1.5, 0], [-0.4, -0.3, 0], [-0.15, 0.75, 0], [0.45, 0.95, 0], [0.8, 0.4, 0]].map((p) => new THREE.Vector3(...p))),
              60,
              0.1,
              16,
            ),
            '#9a8a4a',
          ),
          [-2, -1, 0, 1, 2].map((i) => ball(0.27, '#b98aa0', [0.82 + i * 0.17, -0.12 + Math.abs(i) * 0.06, 0.05], [0.55, 1.35, 0.5], [0, 0, i * 0.28])),
          ball(0.25, '#8d6238', [0.82, 0.3, 0.08]),
          [-1, 1].map((d) => ball(0.36, '#a89a55', [-0.38 + d * 0.32, -0.95, 0], [1, 0.28, 0.5], [0, 0, -d * 0.75])),
          ball(0.2, '#b98aa0', [0.75, -1.45, 0.2], [1.3, 0.3, 0.8]),
        ),
        0.08,
        0,
      ),
    'red-envelope': () =>
      view(
        group(
          box(1.9, 2.8, 0.2, 0.12, '#d92536'),
          box(1.9, 0.75, 0.24, 0.1, '#b9182a', [0, 1.03, 0.02]),
          rod(0.42, 0.14, '#f2b134', [0, 0.62, 0.14], [Math.PI / 2, 0, 0]),
        ),
        0.1,
        -0.3,
      ),
    school: () => house(blue, things.book()),
    bakery: () => house(coral, loaf()),
    stall,
    city: () => view(group(tower(-1, 2, coral), tower(0, 3.3, blue), tower(1, 2.55, gold))),
    farm: () =>
      land(
        place(house(coral, loaf()), -0.45, 0.53, -0.48, 0.48),
        [0, 1, 2].map((i) => box(2.6, 0.18, 0.24, 0.09, gold, [0, 0.04, 0.35 + i * 0.36])),
      ),
    plain: () => land(),
    mountain: () => land(peaks()),
    hill: () => land(ball(1, green, [0, 0, 0], [1.28, 0.83, 1])),
    lake: () => land(ball(1, '#26baff', [0, 0, 0], [1.1, 0.09, 0.83])),
    river: () => land(box(0.75, 0.09, 2.75, 0.04, '#26baff')),
    sea: () =>
      view(
        group(
          box(3, 0.38, 2.7, 0.16, '#26baff'),
          [-1, 0, 1].map((d) => box(0.7, 0.1, 0.16, 0.05, cream, [d * 0.78, 0.21, d * 0.79])),
        ),
        0.54,
      ),
    angkor: () => view(shrine('#cd8650')),
    pyramid: () =>
      view(
        group(Array.from({ length: 12 }, (_, i) => box(3 - i * 0.24, 0.23, 3 - i * 0.24, 0.04, gold, [0, i * 0.22, 0]))),
        0.28,
        -0.62,
      ),
    eiffel: () =>
      view(
        group(
          [-1, 1].map((d) => box(0.26, 3.3, 0.32, 0.08, wood, [d * 0.46, 0, 0], [0, 0, d * 0.3])),
          box(1.75, 0.22, 0.45, 0.05, wood, [0, -0.73, 0]),
          box(1.1, 0.18, 0.45, 0.05, wood, [0, 0.16, 0]),
          box(0.54, 0.25, 0.47, 0.05, wood, [0, 1.37, 0]),
        ),
      ),
    cambodia: () =>
      group(
        box(3, 2, 0.12, 0.06, '#1644a8'),
        box(3, 1, 0.14, 0.04, '#db2339'),
        place(shrine('#ffffff'), 0, -0.32, 0.15, 0.39),
      ),
    japan: () => group(box(3, 2, 0.12, 0.06, '#f7f6ef'), ball(0.58, '#d7143b', [0, 0, 0.08], [1, 1, 0.1])),
    vietnam: () => group(box(3, 2, 0.12, 0.06, '#da1428'), slab(starShape(0.61), 0.04, mat('#ffdf00'), [0, 0, 0.08], 0.01)),
    lantern: () => group(rod(0.42, 2.25, gold), ball(1, coral), rod(0.38, 0.57, gold, [0, -1.19, 0])),
    phone: () =>
      view(
        group(
          box(1.55, 2.9, 0.35, 0.22, '#25284b'),
          box(1.36, 2.4, 0.12, 0.14, '#6addff', [0, 0.1, 0.17]),
          ball(0.1, cream, [0, -1.24, 0.17]),
        ),
      ),
    letter: () =>
      view(
        group(
          box(3, 2, 0.18, 0.11, cream),
          [-1, 1].map((d) => box(1.78, 0.09, 0.1, 0.04, wood, [d * 0.73, 0.49, 0.1], [0, 0, d * 0.58])),
          ball(0.27, coral, [0, 0, 0.15]),
        ),
      ),
  };
  for (const name of ['stall', 'school', 'bakery', 'river', 'lake', 'mountain', 'hill', 'plain', 'sea']) {
    figures[name + '-above'] = () => view(figures[name](), Math.PI / 2, 0);
  }
  figures['cover-community'] = () =>
    group(
      place(figures.school(), -2, -0.5, -1, 1.1),
      place(stall(), 1.86, -0.5, -1, 1.08),
      place(figures.baker(), 0.1, -0.36, 1, 0.96),
      place(more.rabbit(), -2.55, -0.9, 1, 0.64),
      place(things.mango(), 2.34, -1, 1, 0.65),
    );
  // A garden destination, a compass and the rabbit who follows the map.
  figures['cover-grade1-community'] = () =>
    group(
      place(figures.school(), -2.28, -0.22, -0.5, 1.18),
      place(more.rabbit(), -0.12, -0.31, 1, 1.05),
      place(things.flower(), -1.62, -1.12, 1.2, 0.38),
      place(group(
        ball(1.39, '#325395', [0,0,0], [1,1,0.28]),
        ball(1.24, '#f1fdff', [0,0,0.14], [1,1,0.29]),
        [-1,1].map(d => box(0.2,0.14,0.12,0.04,'#268aae',[d*1.04,0,0.39])),
        group(
          mesh(new THREE.ConeGeometry(0.32,1.1,4),coral,[0,0.53,0.62]),
          mesh(new THREE.ConeGeometry(0.32,1.1,4),blue,[0,-0.53,0.62],[1,1,1],[0,0,Math.PI]),
          ball(0.2,cream,[0,0,0.88])
        ).rotateZ(-0.44)
      ),2.24,0.03,0.5,1.02)
    );
  return figures;
}
