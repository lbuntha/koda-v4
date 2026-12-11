import {
  AmbientLight, Box3, BoxGeometry, CanvasTexture, CapsuleGeometry, CircleGeometry, Color, ConeGeometry,
  CylinderGeometry, DirectionalLight, Fog, Group, IcosahedronGeometry, InstancedMesh, MathUtils, Mesh, MeshStandardMaterial, Object3D,
  PerspectiveCamera, Plane, Quaternion, Raycaster, RingGeometry, Scene, SphereGeometry, Sprite, SpriteMaterial, SRGBColorSpace, TorusGeometry, Vector2, Vector3,
  WebGLRenderer, type BufferGeometry, type Material,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { KODA_MODEL_URLS } from "../../../../assets/models/kodaModelUrls";
import type { KodaAvatarId } from "../../../../lib/kodaAvatarIds";
import { directions, stepIn, things, type Direction, type Habitat, type Maze, type Square, type Thing } from "./adventure";
import { bindMazeAvatar, discoveryPose } from "./mazeAvatar";
import { buildMazeCity } from "./mazeCity";

type SceneStop = { id: string; habitat: Habitat; theme: string; thing: Thing };
const avatarClothes = {
  bear: { suit: "#8d55d4", shoe: "#6836a7", sole: "#d7b2fb" },
  fox: { suit: "#d76e31", shoe: "#72362a", sole: "#f6c57f" },
  bunny: { suit: "#e490b5", shoe: "#c05b8a", sole: "#f8d4e4" },
  penguin: { suit: "#647bb1", shoe: "#e09746", sole: "#ffd497" },
  owl: { suit: "#aa7b52", shoe: "#755340", sole: "#e3b680" },
} satisfies Record<KodaAvatarId, { suit: string; shoe: string; sole: string }>;
const scenery = {
  market: { sky: "#dff2e8", ground: "#c8b396" },
  garden: { sky: "#d5ecd4", ground: "#9cb97a" },
  shore: { sky: "#c0e8ef", ground: "#efcea0" },
  street: { sky: "#dddfef", ground: "#afb4bf" },
  room: { sky: "#eadfcf", ground: "#cfb195" },
};

function shape(group: Group, geometry: BufferGeometry, color: string, x = 0, y = 0, z = 0) {
  const mesh = new Mesh(geometry, new MeshStandardMaterial({ color, roughness: 0.72 }));
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}

function crate(parent: Group, x: number, y: number, z: number, color: string) {
  const box = shape(parent, new BoxGeometry(1.8, 0.7, 1.05), color, x, y, z);
  for (const offset of [-0.19, 0.19]) {
    shape(parent, new BoxGeometry(1.83, 0.09, 0.05), "#a4774b", x, y + offset, z + 0.53);
  }
  return box;
}

function tree(group: Group, x: number, z: number, color: string, height: number) {
  shape(group, new CylinderGeometry(0.1, 0.21, height, 7), "#82614a", x, height / 2, z);
  shape(group, new IcosahedronGeometry(1.07, 1), color, x, height + 0.35, z).scale.y = 1.25;
  shape(group, new IcosahedronGeometry(0.65, 1), color, x - 0.52, height + 0.07, z + 0.33);
}

function buildLandmark(group: Group, stop: SceneStop, view: number) {
  const tint = stop.theme;
  const offset = (view - 1) * 1.7;
  switch (stop.habitat) {
    case "market":
      for (const x of [-5, 5]) {
        for (const side of [-1, 1]) {
          shape(group, new BoxGeometry(0.16, 3.2, 0.16), "#985f3d", x + side * 1.58, 1.6, -5);
          shape(group, new BoxGeometry(0.16, 2.7, 0.16), "#985f3d", x + side * 1.58, 1.35, -3.35);
        }
        for (let stripe = 0; stripe < 7; stripe++) {
          shape(group, new BoxGeometry(0.49, 0.13, 2.1), stripe % 2 ? "#fff1d3" : tint, x + (stripe - 3) * 0.47, 3.07, -4.2)
            .rotation.x = 0.18;
        }
        crate(group, x, 0.75, -3.95, "#c69662");
        crate(group, x + 1.65, 0.35, -2.95, "#b3855e");
      }
      tree(group, 1.9 + offset, -7, "#789c61", 2.65);
      break;
    case "garden":
      for (let i = 0; i < 7; i++) tree(group, -8 + i * 2.55, -6.2 - Math.sin(i) * 1.8, i % 2 ? "#629b68" : "#83b87d", 2.1 + ((i + view) % 3) * 0.5);
      for (const x of [-5.2, 0.5, 5.7]) {
        shape(group, new BoxGeometry(2.1, 0.15, 1.4), "#80674f", x + offset * 0.4, 0.08, -2.3);
        shape(group, new BoxGeometry(2.25, 0.19, 0.12), tint, x + offset * 0.4, 0.15, -1.59);
      }
      break;
    case "shore":
      shape(group, new BoxGeometry(80, 0.08, 11), "#63bec7", 0, -0.07, -10);
      for (const x of [-5.5 + offset, 4.4 + offset]) {
        shape(group, new CylinderGeometry(0.045, 0.06, 2.8, 9), "#f0dec9", x, 1.4, -4.6);
        shape(group, new ConeGeometry(1.2, 0.52, 10), tint, x, 2.73, -4.6);
      }
      for (let i = 0; i < 9; i++) shape(group, new BoxGeometry(0.8, 0.18, 0.32), "#b5865d", 3, 0.05, -4.1 - i * 0.36);
      break;
    case "street":
      shape(group, new BoxGeometry(40, 0.05, 3.5), "#8993a0", 0, -0.05, -3.7);
      for (let i = 0; i < 7; i++) {
        const x = -9 + i * 2.8;
        const height = 1.7 + (i % 3) * 0.48;
        shape(group, new BoxGeometry(2.65, height, 2), i % 2 ? "#ccb7aa" : "#a6b8c5", x, height / 2, -7.1);
        shape(group, new BoxGeometry(2.76, 0.17, 2.12), tint, x, height, -7.1);
        shape(group, new BoxGeometry(0.66, 0.88, 0.04), "#7d949f", x, 0.71, -6.08);
      }
      for (let i = 0; i < 5; i++) shape(group, new BoxGeometry(0.26, 0.015, 2), "#fff0d2", offset + i * 0.47, -0.01, -3.7);
      break;
    case "room":
      shape(group, new BoxGeometry(22, 4.6, 0.3), "#e8dbc5", 0, 2.25, -6);
      for (const x of [-5, 0, 5]) {
        shape(group, new BoxGeometry(2.7, 2.8, 0.3), tint, x + offset * 0.45, 1.5, -5.7);
        for (const y of [0.61, 1.22, 1.9, 2.46]) {
          shape(group, new BoxGeometry(2.65, 0.12, 0.57), "#f3d6af", x + offset * 0.45, y, -5.39);
        }
      }
      break;
  }
}

function localDetail(group: Group, stop: SceneStop) {
  const x = stop.id === "fruitStand" || stop.id === "crossing" ? 2 : -2;
  const tint = stop.theme;
  const box = (width: number, height: number, depth: number, color: string, y: number, z = 0) =>
    shape(group, new BoxGeometry(width, height, depth), color, x, y, z);
  switch (stop.id) {
    case "fruitStand":
    case "postOffice":
      crate(group, x, 0.46, 0, tint);
      crate(group, x + 0.25, 1.08, 0, "#cea371");
      break;
    case "flowerGarden":
    case "orchard":
      tree(group, x, 0, tint, 2.9);
      tree(group, x + 1.7, -0.75, "#5c9d66", 2.4);
      break;
    case "beach":
    case "pier":
      box(3.4, 0.2, 0.7, "#bd8e60", 0.54);
      box(0.24, 0.52, 0.62, "#9e6e49", 0.25);
      break;
    case "playground":
    case "sportsCourt":
      box(0.16, 2.5, 0.15, "#eff1d7", 1.23);
      box(1.16, 0.61, 0.14, tint, 2.31);
      shape(group, new TorusGeometry(0.33, 0.05, 8, 26), "#e1985e", x, 2.07, 0.36).rotation.x = -Math.PI / 2;
      break;
    case "cafe":
    case "bakery":
      shape(group, new CylinderGeometry(0.88, 0.88, 0.11, 22), "#ba8055", x, 1.02, 0);
      shape(group, new CylinderGeometry(0.075, 0.18, 1, 12), "#8f644e", x, 0.5, 0);
      shape(group, new ConeGeometry(1.13, 0.36, 12), tint, x, 2.75, 0);
      break;
    case "library":
    case "classroom":
      box(2.3, 1.2, 0.12, tint, 1.74);
      box(2.4, 0.18, 0.6, "#bf976d", 0.75);
      break;
    case "farm":
      box(1.85, 1.1, 1.1, "#d0a072", 0.55);
      shape(group, new ConeGeometry(1.45, 0.8, 4), tint, x, 1.5).rotation.y = Math.PI / 4;
      break;
    case "crossing":
      box(0.11, 2, 0.11, "#5e6b75", 1);
      shape(group, new CylinderGeometry(0.38, 0.38, 0.09, 8), tint, x, 1.85).rotation.x = Math.PI / 2;
      break;
    case "park":
      box(2.2, 0.15, 0.56, "#a36f45", 0.53);
      box(2.2, 0.46, 0.14, "#a36f45", 0.81, -0.23);
      break;
  }
}

function surroundMaze(environment: Group, stop: SceneStop, edge: number) {
  const landscape = new Group();
  const outdoor = stop.habitat !== "room";
  const strip = {
    market: "#a9a879", garden: "#83a96d", shore: "#b8d8cd", street: "#98a7ad", room: "#b99177",
  }[stop.habitat];

  for (const side of [-1, 1]) {
    const x = side * (edge + 2.05);
    shape(landscape, new BoxGeometry(3.0, 0.1, edge * 2 + 4.5), strip, x, -0.06, -0.4);
    for (let i = 0; i < 6; i++) {
      const z = -edge + i * edge * 0.41;
      if (stop.habitat === "market" || stop.habitat === "garden") {
        const green = i % 2 ? "#78a374" : "#8fb481";
        shape(landscape, new IcosahedronGeometry(0.57, 1), green, x + side * 0.25, 0.24, z).scale.set(1, 0.66, 0.8);
        for (const direction of [-1, 1]) {
          shape(landscape, new ConeGeometry(0.105, 0.54, 5), "#adc68b", x + direction * 0.33, 0.18, z + 0.58)
            .rotation.z = direction * 0.32;
        }
      } else if (stop.habitat === "shore") {
        shape(landscape, new IcosahedronGeometry(0.49, 0), "#a9aea1", x, 0.19, z).scale.set(1.2, 0.66, 0.84);
      } else {
        shape(landscape, new BoxGeometry(0.62, 0.045, 0.32), "#e5d1b7", x, 0.004, z);
      }
    }

    if (outdoor && stop.habitat !== "shore") {
      for (const z of [-edge + 0.6, edge + 1.6]) {
        const post = side * (edge + 1.4);
        shape(landscape, new CylinderGeometry(0.075, 0.11, 1.4, 8), "#6e6b51", post, 0.7, z);
        shape(landscape, new BoxGeometry(0.29, 0.37, 0.29), "#ffe0a1", post, 1.44, z);
        shape(landscape, new ConeGeometry(0.255, 0.21, 4), stop.theme, post, 1.71, z).rotation.y = Math.PI / 4;
      }
    }
  }

  if (outdoor) {
    const ridge = stop.habitat === "shore" ? "#92b9ac" : "#a1bc8e";
    for (let i = 0; i < 5; i++) {
      shape(landscape, new IcosahedronGeometry(2.4, 1), ridge, -12 + i * 6, -0.3, -edge - 10)
        .scale.set(2.1, 0.91 + (i % 3) * 0.22, 1.45);
    }
  }

  if (stop.habitat === "market") {
    for (let flag = 0; flag < 9; flag++) {
      const x = (flag - 4) * 0.63;
      const material = flag % 2 ? "#f3d283" : stop.theme;
      const pennant = shape(landscape, new ConeGeometry(0.31, 0.37, 3), material, x, 2.73 + x * x * 0.07, -edge - 0.72);
      pennant.rotation.z = Math.PI;
    }
  }
  environment.add(landscape);
}

function makeThing(kind: Thing) {
  const group = new Group();
  const tint = things[kind].color;
  switch (kind) {
    case "apple":
      shape(group, new SphereGeometry(0.38, 20, 15), tint, 0, 0.35).scale.set(1.05, 0.94, 0.98);
      shape(group, new CylinderGeometry(0.035, 0.049, 0.24, 7), "#714528", 0.02, 0.74).rotation.z = -0.15;
      shape(group, new SphereGeometry(0.16, 12, 8), "#429257", 0.15, 0.8).scale.set(1, 0.35, 0.5);
      break;
    case "flower":
      shape(group, new CylinderGeometry(0.035, 0.05, 0.53, 8), "#528231", 0, 0.25);
      for (let i = 0; i < 5; i++) {
        const turn = i * Math.PI * 2 / 5;
        shape(group, new SphereGeometry(0.15, 12, 8), tint, Math.cos(turn) * 0.17, 0.61, Math.sin(turn) * 0.17)
          .scale.y = 0.7;
      }
      shape(group, new SphereGeometry(0.119, 12, 8), "#ffcd5f", 0, 0.69);
      break;
    case "shell":
      for (let i = -2; i <= 2; i++) {
        shape(group, new SphereGeometry(0.25, 16, 10), tint, i * 0.105, 0.24, Math.abs(i) * 0.036)
          .scale.set(0.7, 0.94 - Math.abs(i) * 0.14, 0.95);
      }
      break;
    case "ball": {
      shape(group, new SphereGeometry(0.38, 24, 16), tint, 0, 0.38);
      for (const rotation of [0, Math.PI / 2, Math.PI / 4]) {
        shape(group, new TorusGeometry(0.378, 0.013, 6, 26), "#85431f", 0, 0.38).rotation.y = rotation;
      }
      break;
    }
    case "cup":
      shape(group, new CylinderGeometry(0.27, 0.2, 0.59, 20), tint, 0, 0.3);
      shape(group, new CylinderGeometry(0.28, 0.28, 0.08, 20), "#fff3d1", 0, 0.6);
      shape(group, new CylinderGeometry(0.031, 0.031, 0.29, 8), "#e85e70", 0.088, 0.73).rotation.z = -0.29;
      break;
    case "book":
      shape(group, new BoxGeometry(0.66, 0.16, 0.53), "#fff1ca", 0, 0.13);
      for (const y of [0.04, 0.22]) shape(group, new BoxGeometry(0.71, 0.045, 0.57), tint, 0, y);
      shape(group, new BoxGeometry(0.06, 0.19, 0.54), tint, -0.32, 0.13);
      break;
    case "egg":
      shape(group, new SphereGeometry(0.31, 20, 14), tint, 0, 0.36).scale.set(0.91, 1.18, 0.91);
      break;
    case "cone":
      shape(group, new BoxGeometry(0.65, 0.11, 0.65), "#75492c", 0, 0.055);
      shape(group, new ConeGeometry(0.27, 0.73, 18), tint, 0, 0.43);
      shape(group, new CylinderGeometry(0.125, 0.177, 0.14, 18), "#fff1d1", 0, 0.38);
      break;
    case "parcel":
      shape(group, new BoxGeometry(0.68, 0.54, 0.61), tint, 0, 0.27);
      shape(group, new BoxGeometry(0.14, 0.012, 0.62), "#f8e4ae", 0.1, 0.55);
      shape(group, new BoxGeometry(0.14, 0.55, 0.015), "#f8e4ae", 0.1, 0.27, 0.309);
      break;
    case "leaf":
      shape(group, new SphereGeometry(0.34, 18, 12), tint, 0, 0.12).scale.set(1.18, 0.16, 0.66);
      shape(group, new CapsuleGeometry(0.026, 0.56, 4, 8), "#a65930", 0, 0.17).rotation.z = Math.PI / 2;
      break;
  }
  group.rotation.y = -0.29;
  return group;
}

function dispose(group: Object3D) {
  const geometries = new Set<BufferGeometry>();
  const materials = new Set<Material>();
  group.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    geometries.add(part.geometry);
    (Array.isArray(part.material) ? part.material : [part.material]).forEach((item) => materials.add(item));
  });
  geometries.forEach((item) => item.dispose());
  materials.forEach((item) => item.dispose());
}

function numberTexture(number: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.beginPath();
  ctx.arc(64, 64, 56, 0, Math.PI * 2);
  ctx.fillStyle = "#fff4c5";
  ctx.fill();
  ctx.strokeStyle = "#277054";
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.font = "bold 73px sans-serif";
  ctx.fillStyle = "#1f4435";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(number), 64, 68);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export function mountWorldScene(
  canvas: HTMLCanvasElement, stop: SceneStop, maze: Maze, avatar: KodaAvatarId, signal: AbortSignal,
) {
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  const palette = scenery[stop.habitat];
  const scene = new Scene();
  scene.background = new Color(palette.sky);
  scene.fog = new Fog(palette.sky, 19, 52);
  const sun = new DirectionalLight("#fff4dc", 2.65);
  sun.position.set(-4, 9, 6);
  scene.add(sun, new AmbientLight("#f1f0ff", 1.35));
  const environment = new Group();
  const tileSize = 1.45;
  const half = (maze.grid.length - 1) / 2;
  const edge = half * tileSize;
  shape(environment, new BoxGeometry(65, 0.2, 50), palette.ground, 0, -0.19, -6);
  const landmarks = new Group();
  buildLandmark(landmarks, stop, 1);
  localDetail(landmarks, stop);
  landmarks.position.z = -edge - 0.96;
  environment.add(landmarks);
  for (const side of [-1, 1]) {
    const verge = side * (edge + 2.47);
    if (stop.habitat === "garden" || stop.habitat === "market" || stop.habitat === "street") {
      tree(environment, verge, 0.8, "#6a9e6c", 2.15);
      tree(environment, verge + side * 1.48, -3.0, "#86ad70", 2.48);
    }
    if (stop.habitat === "market" || stop.habitat === "room") {
      crate(environment, verge - side * 0.18, 0.36, 2.45, "#bb885d");
    }
  }
  surroundMaze(environment, stop, edge);
  scene.add(environment);
  const city = stop.habitat === "room" || stop.habitat === "shore" ? undefined : buildMazeCity(stop.habitat, stop.theme, edge);
  if (city) scene.add(city.root);

  const place = ({ x, z }: Square) => new Vector3((x - half) * tileSize, 0, (z - half) * tileSize);

  const wallColor = { market: "#a37759", garden: "#628d53", shore: "#a68e75", street: "#798d9e", room: "#a98262" }[stop.habitat];
  const wallHeight = stop.habitat === "garden" ? 0.60 : 0.49;
  const walls = new InstancedMesh(
    new BoxGeometry(tileSize * 1.015, wallHeight, tileSize * 1.015),
    new MeshStandardMaterial({ color: wallColor }), maze.grid.flat().filter((open) => !open).length,
  );
  const caps = new InstancedMesh(
    new BoxGeometry(tileSize * 1.025, 0.13, tileSize * 1.025),
    new MeshStandardMaterial({ color: new Color(wallColor).lerp(new Color(stop.theme), 0.34) }), walls.count,
  );
  const paving = new InstancedMesh(
    new BoxGeometry(tileSize * 0.982, 0.13, tileSize * 0.982),
    new MeshStandardMaterial({ color: "#e0ccb1" }), maze.grid.flat().filter(Boolean).length,
  );
  const stamp = new Object3D();
  const streetFurniture = new Group();
  let wallIndex = 0;
  let pathIndex = 0;
  maze.grid.forEach((row, z) => row.forEach((open, x) => {
    stamp.position.copy(place({ x, z }));
    stamp.scale.set(1, 1, 1);
    if (open) {
      stamp.position.y = -0.066;
      stamp.updateMatrix();
      paving.setMatrixAt(pathIndex, stamp.matrix);
      paving.setColorAt(pathIndex++, new Color().setScalar(0.89 + ((x * 11 + z * 3) % 5) * 0.027));
    } else {
      const front = z === maze.grid.length - 1;
      const height = front ? wallHeight * 0.27 : wallHeight;
      stamp.position.y = height / 2;
      stamp.scale.y = height / wallHeight;
      stamp.updateMatrix();
      walls.setMatrixAt(wallIndex, stamp.matrix);
      stamp.position.y = height + 0.02;
      stamp.scale.y = front ? 0.44 : 1;
      stamp.updateMatrix();
      caps.setMatrixAt(wallIndex, stamp.matrix);
      caps.setColorAt(wallIndex++, new Color().setScalar(0.85 + ((x * 13 + z * 7) % 8) * 0.027));
      if (stop.habitat === "street" && x > 0 && x < half * 2 && z > 0 && !front && (x * 5 + z * 3) % 11 < 2) {
        const { x: worldX, z: worldZ } = stamp.position;
        if ((x + z) % 2 === 0) {
          shape(streetFurniture, new BoxGeometry(0.74, 0.22, 0.56), "#c4a485", worldX, height + 0.14, worldZ);
          shape(streetFurniture, new IcosahedronGeometry(0.31, 1), "#6d966d", worldX, height + 0.40, worldZ).scale.y = 0.78;
        } else {
          shape(streetFurniture, new CylinderGeometry(0.039, 0.064, 0.98, 8), "#64736a", worldX, height + 0.49, worldZ);
          shape(streetFurniture, new BoxGeometry(0.28, 0.14, 0.27), "#f5d598", worldX, height + 0.98, worldZ);
        }
      }
    }
  }));
  scene.add(walls, caps, paving, streetFurniture);

  const badges = new Map<number, CanvasTexture | null>();
  const objects = maze.findables.map((candidate) => {
    const group = new Group();
    group.position.copy(place(candidate));
    shape(group, new CircleGeometry(0.49, 24), "#ad967e", 0, 0.011).rotation.x = -Math.PI / 2;
    const ring = shape(group, new TorusGeometry(0.45, 0.045, 8, 32), "#fff0a2", 0, 0.045);
    ring.rotation.x = -Math.PI / 2;
    ring.visible = false;
    const item = makeThing(stop.thing);
    item.scale.setScalar(1.15);
    const badge = new Sprite(new SpriteMaterial({ depthTest: false, toneMapped: false }));
    badge.position.set(0.47, 0.43, 0.22);
    badge.scale.set(0.56, 0.56, 1);
    badge.visible = false;
    group.add(item, badge);
    scene.add(group);
    return { candidate, item, ring, group, badge };
  });

  const camera = new PerspectiveCamera(39, 1, 0.1, 100);
  const pathHints = new Group();
  for (const direction of Object.keys(directions) as Direction[]) {
    const hint = shape(pathHints, new RingGeometry(0.15, 0.20, 18), "#90b879");
    hint.name = direction;
    hint.rotation.x = -Math.PI / 2;
  }
  scene.add(pathHints);
  const avatarRoot = new Group();
  const avatarBody = new Group();
  avatarRoot.add(avatarBody);
  const clothes = avatarClothes[avatar];
  const legs = [-1, 1].map((side) => {
    const hip = new Group();
    hip.position.set(side * 0.21, 0.45, 0.02);
    shape(hip, new CapsuleGeometry(0.133, 0.264, 6, 12), clothes.suit, 0, -0.15, 0);
    const foot = new Group();
    foot.position.set(0, -0.35, 0);
    shape(foot, new SphereGeometry(0.17, 18, 12), clothes.shoe, 0, 0, 0.095).scale.set(1, 0.53, 1.46);
    shape(foot, new SphereGeometry(0.174, 18, 12), clothes.sole, 0, -0.049, 0.095).scale.set(1, 0.24, 1.46);
    hip.add(foot);
    avatarBody.add(hip);
    return { hip, foot, side };
  });
  const placeholder = new Group();
  shape(placeholder, new SphereGeometry(0.37, 18, 12), clothes.suit, 0, 1.28);
  shape(placeholder, new SphereGeometry(0.34, 18, 12), clothes.suit, 0, 0.72);
  shape(placeholder, new SphereGeometry(0.23, 18, 12), "#f4d7b0", 0, 1.22, 0.24).scale.set(1.1, 0.81, 0.68);
  for (const x of [-0.24, 0.24]) shape(placeholder, new SphereGeometry(0.14, 14, 10), clothes.suit, x, 1.55);
  for (const x of [-0.13, 0.13]) shape(placeholder, new SphereGeometry(0.046, 12, 8), "#372325", x, 1.3, 0.33);
  avatarBody.add(placeholder);
  scene.add(avatarRoot);
  avatarRoot.position.copy(place(maze.start));
  const shadowMaterial = new MeshStandardMaterial({ color: "#596048", transparent: true, opacity: 0.27, depthWrite: false });
  const shadow = new Mesh(new CircleGeometry(0.52, 28), shadowMaterial);
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(1, 0.72, 1);
  scene.add(shadow);
  const discoveryBurst = new Group();
  const sparkles = Array.from({ length: 8 }, (_, index) =>
    shape(discoveryBurst, new IcosahedronGeometry(0.095, 0), index % 2 ? "#fff1a1" : "#f4bb55"),
  );
  discoveryBurst.visible = false;
  scene.add(discoveryBurst);
  const motionAllowed = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const focus = avatarRoot.position.clone();
  const cheerFrom = new Quaternion();
  const cheerTo = new Quaternion();
  const recoilAxis = new Vector3();
  const worldToLocal = new Quaternion();
  let poseAvatar: ReturnType<typeof bindMazeAvatar> | undefined;
  let nextBlink = performance.now() + 1350;
  let cheerAt = -Infinity;
  let turnForCheer = false;
  let bumpedAt = -Infinity;
  let stride = 0;
  let wasExpressive = false;
  let animation = 0;
  let sceneFrame = 0;
  const render = (now = performance.now(), force = true) => {
    if (signal.aborted) return;
    const reactionAge = (now - cheerAt) / 1000;
    const reaction = discoveryPose(reactionAge, !motionAllowed);
    const blinkTime = (now - nextBlink) / 170;
    const blink = motionAllowed && blinkTime > 0 && blinkTime < 1 ? Math.sin(blinkTime * Math.PI) ** 1.4 : 0;
    if (blinkTime >= 1) nextBlink = now + 2600 + Math.random() * 1300;

    if (turnForCheer && reactionAge < 0.91) {
      const turn = motionAllowed ? MathUtils.smoothstep(reactionAge, 0, 0.19) : 1;
      avatarRoot.quaternion.slerpQuaternions(cheerFrom, cheerTo, turn);
    }
    const recoilTime = MathUtils.clamp((now - bumpedAt) / 250, 0, 1);
    const recoil = motionAllowed ? Math.sin(recoilTime * Math.PI * 2) * (1 - recoilTime) * 0.15 : 0;
    worldToLocal.copy(avatarRoot.quaternion).invert();
    avatarBody.position.copy(recoilAxis).applyQuaternion(worldToLocal).multiplyScalar(recoil);
    if (turnForCheer) avatarBody.position.y += reaction.jump;
    avatarBody.scale.y = 1 - (turnForCheer ? 0.088 * reaction.landing : 0);
    shadowMaterial.opacity = 0.27 - (turnForCheer ? reaction.jump * 0.48 : 0);
    poseAvatar?.({ stride, blink, ...reaction });
    const expressive = blink > 0 || reaction.delight > 0 || recoilTime < 1;
    const needsDraw = force || expressive || wasExpressive;
    wasExpressive = expressive;
    if (!needsDraw) return;
    camera.position.set(focus.x * 0.88, 8.6, focus.z + 9.3);
    camera.lookAt(focus.x * 0.88, 0, focus.z - 1.84);
    renderer.render(scene, camera);
  };
  const setPosition = (square: Square, found: ReadonlyMap<number, number>, newlyFound?: number) => {
    cancelAnimationFrame(animation);
    animation = 0;
    const from = avatarRoot.position.clone();
    const to = place(square);
    for (const hint of pathHints.children) {
      const next = stepIn(maze, square, hint.name as Direction);
      hint.visible = next !== square && !maze.findables.some(({ x, z, id }) => x === next.x && z === next.z && !found.has(id));
      hint.position.copy(place(next)).setY(0.025);
    }
    for (const { candidate, group, item, ring, badge } of objects) {
      const distance = Math.abs(candidate.x - square.x) + Math.abs(candidate.z - square.z);
      const number = found.get(candidate.id);
      group.visible = distance <= 4;
      item.visible = number === undefined || candidate.id === newlyFound;
      ring.visible = number !== undefined;
      if (number !== undefined && !badge.material.map) {
        if (!badges.has(number)) badges.set(number, numberTexture(number));
        badge.material.map = badges.get(number) ?? null;
        badge.material.needsUpdate = true;
      }
      badge.visible = number !== undefined && badge.material.map !== null;
    }
    const moving = from.distanceToSquared(to) > 0.01;
    if (moving) {
      bumpedAt = -Infinity;
      turnForCheer = false;
      avatarRoot.lookAt(to);
    }
    const foundItem = objects.find(({ candidate }) => candidate.id === newlyFound)?.item;
    discoveryBurst.position.copy(to);
    const start = performance.now();
    if (foundItem) cheerAt = start + (motionAllowed && moving ? 260 : 0);
    const walk = (now: number) => {
      animation = 0;
      const t = motionAllowed && moving ? Math.min(1, (now - start) / (foundItem ? 400 : 320)) : 1;
      stride = t < 1 ? Math.sin(t * Math.PI * 2) : 0;
      avatarRoot.position.lerpVectors(from, to, t);
      avatarRoot.position.y = stride ** 2 * 0.066;
      for (const { hip, foot, side } of legs) {
        hip.rotation.x = stride * side * 0.81;
        hip.position.y = 0.45 + Math.max(0, stride * side) * 0.075;
        foot.rotation.x = -hip.rotation.x * 0.56;
      }
      shadow.position.copy(avatarRoot.position).setY(0.007);
      if (foundItem) {
        const seconds = t * 0.40;
        foundItem.position.y = 3.45 * seconds - 4.9 * seconds ** 2;
        foundItem.rotation.y = t * Math.PI;
        foundItem.scale.setScalar(1.15 * (1 - t));
        foundItem.visible = t < 1;
        if (t === 1) {
          cheerAt = now;
          turnForCheer = true;
          cheerFrom.copy(avatarRoot.quaternion);
          avatarRoot.lookAt(camera.position.x, avatarRoot.position.y, camera.position.z);
          cheerTo.copy(avatarRoot.quaternion);
          avatarRoot.quaternion.copy(cheerFrom);
        }
      }
      discoveryBurst.visible = Boolean(foundItem && t < 1);
      if (discoveryBurst.visible) {
        sparkles.forEach((sparkle, index) => {
          const angle = index * Math.PI / 4;
          const spread = 0.24 + t * 0.69;
          const seconds = t * 0.40;
          sparkle.position.set(Math.cos(angle) * spread, 0.39 + (2.1 + 0.22 * (index % 3)) * seconds - 4.9 * seconds ** 2, Math.sin(angle) * spread);
          sparkle.scale.setScalar(1 - t);
        });
      }
      focus.copy(avatarRoot.position).setY(0);
      render(now);
      if (t < 1 && !signal.aborted) animation = requestAnimationFrame(walk);
    };
    walk(start);
  };

  const resize = () => {
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.fov = camera.aspect < 1 ? 44 : 37;
    camera.updateProjectionMatrix();
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    render();
  };
  const observer = new ResizeObserver(resize);
  const stopRendering = () => {
    cancelAnimationFrame(animation);
    cancelAnimationFrame(sceneFrame);
    observer.disconnect();
    objects.forEach(({ badge }) => badge.material.dispose());
    badges.forEach((texture) => texture?.dispose());
    dispose(scene);
    renderer.dispose();
    if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();
  };
  signal.addEventListener("abort", stopRendering, { once: true });
  resize();
  observer.observe(canvas);
  setPosition(maze.start, new Map());
  const started = performance.now();
  let lastFrame = started;
  const animateScene = (now: number) => {
    if (signal.aborted) return;
    if (now - lastFrame >= 32) {
      lastFrame = now;
      if (motionAllowed && city) city.animate((now - started) / 1000);
      if (!animation) render(now, Boolean(motionAllowed && city));
    }
    sceneFrame = requestAnimationFrame(animateScene);
  };
  sceneFrame = requestAnimationFrame(animateScene);

  void new GLTFLoader().loadAsync(KODA_MODEL_URLS[avatar]).then(({ scene: model }) => {
    if (signal.aborted) {
      dispose(model);
      return;
    }
    const bounds = new Box3().setFromObject(model);
    const center = bounds.getCenter(new Vector3());
    const scale = 1.55 / bounds.getSize(new Vector3()).y;
    model.scale.setScalar(scale);
    model.position.set(-center.x * scale, 0.37 - bounds.min.y * scale, -center.z * scale);
    for (const name of ["FootL", "FootR"]) {
      const foot = model.getObjectByName(name);
      if (foot) foot.visible = false;
    }
    avatarBody.remove(placeholder);
    dispose(placeholder);
    avatarBody.add(model);
    poseAvatar = bindMazeAvatar(model, clothes.suit, clothes.sole);
    render();
  }).catch(() => { /* Keep the 3D stand-in when the selected model is unavailable. */ });

  const raycaster = new Raycaster();
  const walkablePlane = new Plane(new Vector3(0, 1, 0), 0);
  const hitDirection = (clientX: number, clientY: number, current: Square) => {
    const rect = canvas.getBoundingClientRect();
    raycaster.setFromCamera(new Vector2(
      (clientX - rect.left) / rect.width * 2 - 1,
      1 - (clientY - rect.top) / rect.height * 2,
    ), camera);
    const position = raycaster.ray.intersectPlane(walkablePlane, new Vector3());
    if (!position) return undefined;
    const hit = { x: Math.round(position.x / tileSize + half), z: Math.round(position.z / tileSize + half) };
    return (Object.keys(directions) as Direction[]).find((direction) => {
      const neighbor = stepIn(maze, current, direction);
      return neighbor !== current && neighbor.x === hit.x && neighbor.z === hit.z;
    });
  };
  const bump = (direction: Direction) => {
    if (!motionAllowed) return;
    const { x, z } = directions[direction];
    recoilAxis.set(x, 0, z);
    bumpedAt = performance.now();
  };
  return { setPosition, hitDirection, bump };
}
