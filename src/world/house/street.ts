import type { Group, Mesh, MeshBasicMaterial, Object3D } from "three";
import type { HouseRoomId } from "../../lib/houseParts";
import { createActor, type Actor } from "../../skills/kit/world3d/avatar/actor";
import { disposeTree } from "../../skills/kit/world3d/avatar/loadAvatar";
import type { Walker, WalkerLook } from "../../skills/kit/world3d/avatar/walker";
import type { Solid } from "../../skills/kit/world3d/avatar/solids";
import type { Motions } from "../../skills/kit/world3d/motion/motions";
import { lowMemoryDevice } from "../../skills/kit/world3d/perf";
import { addClouds } from "../../skills/kit/world3d/scenery";
import { cityPeople, farColour, looksFor } from "../city/cityPeople";
import { HOUSE_LOOKS, type HouseLook, type HouseLookId } from "./looks";
import { LEAF, type HouseKit } from "./shell";
import { FAR_ROUTE, STREET_ROUTES, STRETCH, stretchesNear, type StreetRoute } from "./streetRoutes";

/** The dashes on the road and the paving stones repeat every tile. */
const TILE = 2.6;

/**
 * Where a child's house stands: a street in Koda City. Neighbours' houses in the
 * same nine styles, a road with lamps, the city's towers far off, clouds, and
 * neighbours who walk by and say hello, so Koda is never alone at home.
 *
 * The street never ends: the home stretch is drawn once, and one more stretch
 * is drawn once and stood again wherever Koda walks (the copies share its
 * shapes, so a long walk costs a phone nothing). Everything is data: a
 * neighbour is one row, a gate is one row in streetRoutes.ts.
 */
interface Neighbour { x: number; z: number; look: HouseLookId; rooms: readonly HouseRoomId[]; far?: boolean }
interface Stretch {
  houses: readonly Neighbour[];
  /** x, z, size. */
  trees: readonly (readonly [number, number, number])[];
  lamps: readonly number[];
  hedges: readonly number[];
}

const TWO = ["bedroom", "living"] as const;
const THREE = ["bedroom", "living", "study"] as const;
const FIVE = ["bedroom", "living", "bath", "study", "guest"] as const;
const HOME: Stretch = {
  houses: [
    { x: -17.5, z: -0.5, look: "cottage", rooms: THREE },
    { x: 19, z: -0.5, look: "town", rooms: THREE },
    { x: -27, z: -15, look: "castle", rooms: FIVE, far: true },
    { x: -16, z: -15, look: "farm", rooms: THREE, far: true },
    { x: -6, z: -15, look: "sea", rooms: THREE, far: true },
    { x: 4.5, z: -15, look: "khmer", rooms: THREE, far: true },
    { x: 15.5, z: -15, look: "starter", rooms: TWO, far: true },
    { x: 26, z: -15, look: "villa", rooms: FIVE, far: true },
  ],
  trees: [[-8, -2.6, 1.15], [12, -2.4, 1.25], [-9.6, -5, 0.9], [2.4, -5, 1], [9.4, -5, 1.1], [-25.5, 0, 1.3], [28.5, 1, 1.2], [-11.6, -12, 1.1], [-1.4, -12, 1], [10.2, -12, 1.2], [21.4, -12, 1], [-22, -12, 1.2]],
  lamps: [-26, -13.6, -5.8, 7.6, 14.5, 27],
  hedges: [-9.3, 12.6],
};
const NEXT: Stretch = {
  houses: [
    { x: -24, z: -0.5, look: "farm", rooms: THREE },
    { x: -9.5, z: -0.5, look: "khmer", rooms: THREE },
    { x: 7, z: -0.5, look: "sea", rooms: THREE },
    { x: 21.5, z: -0.5, look: "castle", rooms: FIVE },
    { x: -27, z: -15, look: "town", rooms: THREE, far: true },
    { x: -14, z: -15, look: "villa", rooms: FIVE, far: true },
    { x: 1, z: -15, look: "cottage", rooms: THREE, far: true },
    { x: 14, z: -15, look: "space", rooms: THREE, far: true },
    { x: 26, z: -15, look: "starter", rooms: TWO, far: true },
  ],
  trees: [[-16.6, 0, 1.2], [-1.6, -2, 1.1], [14.2, -1, 1.2], [30, 0, 1.2], [-20, -12, 1.1], [-6, -12, 1.2], [8, -12, 1], [20, -12, 1.1]],
  lamps: [-28, -17, -6, 5.5, 14, 26],
  hedges: [-17, 0, 14.4],
};

/** The pavement in front of the houses, where neighbours walk. */
export const PAVEMENT_Z = 7;
/** How far to each side of Koda neighbours walk before they turn back. */
const ENDS = 19;
/** How far Koda can be sent in one tap; the street goes on when it gets there. Over the crossing is the far pavement. */
const REACH = 30;
const FRONT = 13.4;
const GATE_Z = 5.2;
const GATE_POST = 1.05;
const POST = { x: -4.5, z: 5.6 };
const CHAT = [{ x: -8, z: 3.6, yaw: Math.PI / 2 }, { x: -6.7, z: 3.6, yaw: -Math.PI / 2 }];

interface Person { actor: Actor; root: Group; walker: Walker | null; stop?: { x: number; z: number; yaw: number }; pause: number; way: 1 | -1; greeted: number }

export function buildStreet({ draw, root, motions, motion, avoid, signs = {}, small = lowMemoryDevice(), people: load = cityPeople }: {
  draw: HouseKit;
  root: Group;
  motions: Motions;
  motion: boolean;
  /** The child's own character: no neighbour is their double. */
  avoid?: string;
  /** The words on each gate, by route id. */
  signs?: Readonly<Record<string, string>>;
  small?: boolean;
  people?: typeof cityPeople;
}) {
  const { kit, box, ball, rod, settle } = draw;
  const M = kit.three;
  const flat = { shadow: false };

  /* The ground, the road, the city far off and the clouds: always round Koda, moved a tile at a time so nobody sees them move. */
  const around = new M.Group();
  root.add(around);
  const ground = new M.Group();
  around.add(ground);
  kit.add(ground, new M.CylinderGeometry(100, 100, 0.2, 48), "#8fd08a", 0, -0.1, -10, flat);
  /* Our street in front, and the next one behind the back gardens. */
  for (const [z, wide] of [[10.2, 4], [-8.4, 3]] as const) {
    box(ground, "#8790a6", 150, 0.03, wide, 0, 0.02, z, flat);
    for (let i = -29; i < 30; i++) box(ground, "#ffffff", 1.2, 0.012, 0.1, i * TILE, 0.042, z, flat);
  }
  for (const [z, wide] of [[PAVEMENT_Z, 1.9], [12.9, 1.4], [-6.2, 1.2], [-10.6, 1.2]] as const) {
    box(ground, "#e7e3ee", 150, 0.05, wide, 0, 0.025, z, flat);
    for (let i = -58; i < 59; i++) box(ground, "#d3cddd", 0.04, 0.01, wide, (i * TILE) / 2, 0.052, z, flat);
  }
  settle(ground);
  const far = new M.Group();
  around.add(far);
  for (let i = 0; i < 30; i++) {
    const x = -73 + i * 5;
    const h = 5 + ((i * 17) % 9);
    const w = 3.2 + (i % 3) * 0.7;
    box(far, ["#b4cbe8", "#c3d3ee", "#cfc8ec"][i % 3], w, h, 3, x, h / 2, -62 - (i % 2) * 6, flat);
    for (let y = 2; y < h - 1; y += 1.7) box(far, "#e6eefb", w * 0.8, 0.5, 0.1, x, y, -60.4 - (i % 2) * 6, flat);
  }
  settle(far);
  addClouds(M, around, motions, (parent, geometry, color, x, y, z) => kit.add(parent, geometry, color, x, y, z, { glow: "#5b6b8c", shadow: false }), [[-16, 11, -26, 1.7], [-4, 13.5, -30, 2], [7, 10.5, -24, 1.4], [19, 13, -28, 1.9], [-28, 14, -32, 2.2]], [-36, 36]);

  /* ---- the stretches ---- */
  /** A gate over the pavement's edge, with its words: the way to somewhere else. */
  const signMaps = new Map<string, Mesh["material"]>();
  const words = (route: StreetRoute) => {
    const had = signMaps.get(route.id);
    if (had) return had;
    const canvas = typeof document === "undefined" ? null : document.createElement("canvas");
    const x = canvas?.getContext?.("2d");
    if (!canvas || !x) return null;
    canvas.width = 512;
    canvas.height = 112;
    x.fillStyle = route.color;
    x.fillRect(0, 0, 512, 112);
    x.fillStyle = "#ffffff";
    x.textAlign = "center";
    x.textBaseline = "middle";
    const text = signs[route.id] ?? "";
    let px = 64;
    do x.font = `800 ${px}px ${getComputedStyle(document.body).fontFamily || "system-ui, sans-serif"}`;
    while (x.measureText(text).width > 440 && (px -= 3) > 20);
    x.fillText(text, 256, 60);
    const map = new M.CanvasTexture(canvas);
    map.colorSpace = M.SRGBColorSpace;
    const material = new M.MeshBasicMaterial({ map });
    signMaps.set(route.id, material);
    return material;
  };
  const gate = (g: Group, route: StreetRoute) => {
    for (const side of [-GATE_POST, GATE_POST]) {
      rod(g, "#ffffff", 0.09, 0.11, 2.7, route.x + side, 1.35, GATE_Z);
      ball(g, route.color, 0.17, route.x + side, 2.78, GATE_Z);
      ball(g, LEAF, 0.3, route.x + side, 0.18, GATE_Z);
      ball(g, "#f472b6", 0.1, route.x + side, 0.46, GATE_Z + 0.14);
    }
    box(g, route.color, GATE_POST * 2 + 0.5, 0.62, 0.14, route.x, 2.42, GATE_Z);
    box(g, "#efe6da", 1.7, 0.035, 1.4, route.x, 0.02, GATE_Z + 0.1, flat);
  };
  /** The board's words are a picture, so they stay their own mesh. */
  const board = (g: Group, route: StreetRoute) => {
    const material = words(route);
    if (!material) return;
    const mesh = new M.Mesh(new M.PlaneGeometry(2.4, 0.525), material);
    mesh.position.set(route.x, 2.42, GATE_Z + 0.08);
    g.add(mesh);
  };
  const things = (g: Group, s: Stretch) => {
    for (const [x, z, size] of s.trees) {
      rod(g, "#9a6a45", 0.16 * size, 0.22 * size, 1.6 * size, x, 0.8 * size, z);
      for (const [a, b, r] of [[0, 2.3, 0.95], [-0.55, 1.85, 0.7], [0.6, 1.9, 0.72]]) ball(g, a ? "#5bb56c" : LEAF, r * size, x + a * size, b * size, z);
    }
    for (const x of s.hedges) for (let i = 0; i < 7; i++) ball(g, LEAF, 0.42, x, 0.25, -1.4 + i * 0.75, flat);
    for (const x of s.lamps) {
      rod(g, "#4b5472", 0.05, 0.09, 3, x, 1.5, 6.1);
      rod(g, "#4b5472", 0.03, 0.24, 0.18, x, 3.24, 6.1);
      ball(g, "#fff3ea", 0.2, x, 3.05, 6.1, { glow: "#ffc2a0", shadow: false });
    }
  };
  const homes = (g: Group, s: Stretch, night: boolean) => {
    for (const n of s.houses) {
      const h = new M.Group();
      h.position.set(n.x, 0, n.z);
      g.add(h);
      draw.drawHouse(h, HOUSE_LOOKS[n.look] as HouseLook, n.rooms, { night, far: Boolean(n.far) });
    }
  };

  /* The home stretch: its things, a crossing and a postbox by the garden. */
  const still = new M.Group();
  root.add(still);
  things(still, HOME);
  for (let i = 0; i < 6; i++) box(still, "#ffffff", 0.34, 0.014, 3.6, -2.2 + i * 0.52, 0.046, 10.2, flat);
  rod(still, "#7a5238", 0.05, 0.05, 0.9, POST.x, 0.45, POST.z);
  box(still, "#e11d48", 0.34, 0.3, 0.5, POST.x, 1, POST.z);
  for (const route of STREET_ROUTES) gate(still, route);
  settle(still);
  for (const route of STREET_ROUTES) board(still, route);
  /* The next stretch, drawn once and out of sight; `copies` stand where Koda is. */
  const pattern = new M.Group();
  things(pattern, NEXT);
  gate(pattern, FAR_ROUTE);
  settle(pattern);
  board(pattern, FAR_ROUTE);

  /* The houses are drawn again only when their lights go on or off. */
  const nearHomes = new M.Group();
  root.add(nearHomes);
  const farHomes = new M.Group();
  pattern.add(farHomes);
  const copies = Array.from({ length: 3 }, () => ({ g: new M.Group(), at: 0 }));
  for (const c of copies) root.add(c.g);
  /** A tap on a gate, wherever it stands. */
  const picks = new Map<string, Object3D>();
  const unseen = new M.MeshBasicMaterial({ visible: false });
  const pickShape = new M.BoxGeometry(2.6, 3.1, 0.8);
  const pick = (route: StreetRoute, name: string) => {
    const mesh = new M.Mesh(pickShape, unseen);
    mesh.position.set(route.x, 1.5, GATE_Z);
    root.add(mesh);
    picks.set(name, mesh);
    return mesh;
  };
  for (const route of STREET_ROUTES) pick(route, `route:${route.id}`);
  const farPicks = copies.map((_, i) => pick(FAR_ROUTE, `route:${FAR_ROUTE.id}:${i}`));

  let lit: boolean | null = null;
  const setNight = (night: boolean) => {
    if (lit === night) return;
    lit = night;
    for (const g of [nearHomes, farHomes]) {
      disposeTree(g);
      g.clear();
    }
    homes(nearHomes, HOME, night);
    homes(farHomes, NEXT, night);
    /* Copies share the pattern's shapes and colours: nothing is made twice. */
    for (const c of copies) {
      c.g.clear();
      c.g.add(pattern.clone());
    }
  };
  /** Everything stands where Koda is now. */
  const moveTo = (x: number) => {
    around.position.x = Math.round(x / TILE) * TILE;
    const want = stretchesNear(x);
    /* One already standing right stays; the spare ones move ahead. */
    const free = copies.filter((c) => !want.includes(c.at));
    for (const i of want) if (!copies.some((c) => c.at === i)) free.shift()!.at = i;
    copies.forEach((c, i) => {
      c.g.visible = farPicks[i].visible = want.includes(c.at);
      c.g.position.x = c.at * STRETCH;
      farPicks[i].position.x = c.at * STRETCH + FAR_ROUTE.x;
    });
  };
  moveTo(0);

  /** What Koda walks round, near `x`. */
  const solidsNear = (x: number): Solid[] => [0, ...stretchesNear(x)].flatMap((i) => {
    const s = i === 0 ? HOME : NEXT;
    const gates = i === 0 ? STREET_ROUTES : [FAR_ROUTE];
    return [
      ...s.lamps.map((at) => ({ x: at, z: 6.1, r: 0.1 })),
      ...s.hedges.flatMap((at) => Array.from({ length: 7 }, (_, n) => ({ x: at, z: -1.4 + n * 0.75, r: 0.4 }))),
      ...gates.flatMap((r) => [-GATE_POST, GATE_POST].map((side) => ({ x: r.x + side, z: GATE_Z, r: 0.24 }))),
      ...(i === 0 ? [{ ...POST, r: 0.25 }, ...(small ? [] : CHAT.map(({ x: at, z }) => ({ x: at, z, r: 0.3 })))] : []),
    ].map((one) => ({ ...one, x: one.x + i * STRETCH }));
  }).filter((one) => Math.abs(one.x - x) < REACH + 3);

  /* The neighbours. Two walk by; two more chat by the next gate, on a phone with room for them. */
  const crowd = new M.Group();
  root.add(crowd);
  const town = load(M);
  const looks = looksFor(small).filter((l) => l.avatar !== avoid);
  const persons: Person[] = [];
  const add = (look: WalkerLook, at: { x: number; z: number; yaw: number }, stays: boolean) => {
    const person: Person = { actor: createActor({ x: at.x, y: 0, z: at.z }, at.yaw, "planted", { expressive: motion }), root: new M.Group(), walker: null, stop: stays ? at : undefined, pause: stays ? 2 + at.x * 0.1 : 0, way: at.x < 0 ? 1 : -1, greeted: -99 };
    /* A plain figure in their colour while the real one loads. */
    const figure = new M.Mesh(new M.CapsuleGeometry(0.24, 0.7, 4, 10), new M.MeshStandardMaterial({ color: farColour(look), roughness: 0.8 }));
    figure.position.y = 0.6;
    person.root.add(figure);
    crowd.add(person.root);
    persons.push(person);
    void town.dress(look).then((walker) => {
      if (!walker) return;
      disposeTree(figure);
      person.root.remove(figure);
      person.root.add(walker.root);
      person.walker = walker;
    });
  };
  /* A different pair every day. */
  const day = new Date().getDate();
  const look = (i: number) => looks[(day * 3 + i) % looks.length];
  add(look(0), { x: 5.2, z: PAVEMENT_Z, yaw: 0 }, false);
  add(look(1), { x: -12, z: PAVEMENT_Z + 0.45, yaw: 0 }, false);
  if (!small) {
    CHAT.forEach((at, i) => add(look(2 + i), at, true));
  }

  let clock = 0;
  /** Where Koda is along the street. */
  let centre = 0;
  const stroll = (p: Person) => {
    /* Off one end of the street and back again. */
    const off = p.actor.pose().x - centre;
    if (Math.abs(off) >= ENDS - 0.2) p.way = off > 0 ? -1 : 1;
    void p.actor.walkTo({ x: centre + p.way * ENDS, y: 0, z: p.actor.pose().z }, 1.05);
  };
  if (motion) for (const p of persons) if (!p.stop) stroll(p);

  return {
    /** Where Koda may walk from `x`, and what is in the way there. */
    walkable: (x: number) => ({ area: { left: x - REACH, right: x + REACH, front: FRONT }, solids: solidsNear(x) }),
    /** The gates a child can tap. */
    picks,
    /** Where Koda stands to go through a gate: the one tapped, or the nearest that leads there. */
    gateFront(name: string, from: number) {
      const same = [...picks].filter(([id, g]) => g.visible && (id === name || id.startsWith(`${name}:`))).map(([, g]) => g);
      const at = same.sort((a, b) => Math.abs(a.position.x - from) - Math.abs(b.position.x - from))[0];
      return at ? { x: at.position.x, z: GATE_Z + 0.2 } : null;
    },
    /** Koda is here now: the street goes on to both sides. */
    moveTo(x: number) {
      if (Math.abs(x - centre) < 0.5) return;
      centre = x;
      moveTo(x);
      /* A neighbour left far behind turns up again ahead. */
      for (const p of persons) {
        const at = p.actor.pose();
        if (p.stop || Math.abs(at.x - x) < ENDS + 8) continue;
        p.way = at.x > x ? 1 : -1;
        p.actor.place({ x: x + p.way * ENDS, y: 0, z: at.z });
        p.way = p.way === 1 ? -1 : 1;
        p.pause = motion ? 0.1 : 0;
      }
    },
    setNight,
    /** The people in front of the house step out of the picture while the child looks inside. */
    showPeople: (on: boolean) => void (crowd.visible = on),
    /** `koda`: where Koda stands in the garden, or null when indoors. Returns true when a neighbour has just said hello. */
    update(dt: number, koda: { x: number; z: number } | null, eye: { x: number; y: number; z: number }): boolean {
      clock += dt;
      let hello = false;
      for (const p of persons) {
        const at = p.actor.pose();
        if (motion && p.pause > 0 && (p.pause -= dt) <= 0) {
          if (p.stop) {
            /* Chatting: a nod, now and then a laugh. */
            if (Math.sin(clock * 7.3 + at.x) > 0.6) void p.actor.yay();
            else void p.actor.nod();
            p.pause = 2.5 + ((clock * 1.7) % 3);
          } else stroll(p);
        }
        if (motion && koda && crowd.visible && !p.stop && p.pause <= 0 && (Math.abs(at.x - koda.x) < 0.5 || Math.hypot(at.x - koda.x, at.z - koda.z) < 1.3) && clock - p.greeted > 20) {
          /* Passing the gate: stop, turn to Koda, hop hello, walk on. */
          p.greeted = clock;
          p.pause = 2.6;
          /* Koda is standing in the way: go back the other way after. */
          if (Math.abs(at.z - koda.z) < 0.8) p.way = koda.x > at.x ? -1 : 1;
          hello = true;
          p.actor.idle();
          void p.actor.lookAt({ x: koda.x, y: 0, z: koda.z }).then(() => p.actor.jump());
        }
        const pose = p.actor.step(dt);
        p.root.position.set(pose.x, pose.y + 0.05, pose.z);
        p.root.rotation.y = pose.yaw;
        p.walker?.draw(pose);
        p.walker?.detail(Math.hypot(pose.x - eye.x, eye.y, pose.z - eye.z));
      }
      return hello;
    },
    dispose() {
      town.dispose();
      for (const m of signMaps.values()) (m as MeshBasicMaterial).map?.dispose();
      disposeTree(pattern);
      for (const c of copies) c.g.clear();
      /* The walkers' shapes are shared and belong to `town`. */
      for (const p of persons) if (p.walker) p.root.remove(p.walker.root);
    },
  };
}
