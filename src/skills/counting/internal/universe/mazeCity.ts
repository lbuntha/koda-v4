import {
  BoxGeometry, Color, CylinderGeometry, Group, InstancedMesh, Mesh, MeshStandardMaterial, Object3D,
} from "three";
import type { Habitat } from "./adventure";

const buildingColors = ["#b4917e", "#a3b3bd", "#e8bf9d", "#9ba8a7", "#cead88", "#c3a5a5"];
const carColors = ["#db7955", "#508c9b", "#d4a447", "#788daa"];

export function buildMazeCity(habitat: Habitat, theme: string, edge: number) {
  const root = new Group();
  const cube = new BoxGeometry(1, 1, 1);
  const materials = new Map<string, MeshStandardMaterial>();
  const material = (color: string) => {
    let result = materials.get(color);
    if (!result) {
      result = new MeshStandardMaterial({ color, roughness: 0.79 });
      materials.set(color, result);
    }
    return result;
  };
  const box = (parent: Group, color: string, width: number, height: number, depth: number, x: number, y: number, z: number) => {
    const item = new Mesh(cube, material(color));
    item.scale.set(width, height, depth);
    item.position.set(x, y, z);
    parent.add(item);
    return item;
  };

  const avenue = edge + 3.05;
  const extent = edge + 14;
  for (const z of [-avenue, avenue]) {
    box(root, "#c5bca8", extent * 2, 0.08, 4.7, 0, -0.065, z);
    box(root, "#757e84", extent * 2, 0.08, 3.25, 0, -0.048, z);
    for (let x = -extent + 1; x < extent; x += 2.05) {
      box(root, "#eedcad", 0.93, 0.015, 0.071, x, 0.004, z);
    }
  }
  for (const x of [-avenue, avenue]) {
    box(root, "#c5bca8", 4.7, 0.06, extent * 2, x, -0.08, 0);
    box(root, "#7f8a90", 3.25, 0.07, extent * 2, x, -0.054, 0);
    for (let mark = 0; mark < 5; mark++) {
      for (const sign of [-1, 1]) {
        box(root, "#f0e5d1", 0.18, 0.012, 2.6, x - 0.81 + mark * 0.41, 0.008, sign * (avenue - 2.32));
      }
    }
  }

  const windows: {x: number; y: number; z: number; color: string}[] = [];
  for (let row = 0; row < 2; row++) {
    for (let i = -4; i <= 4; i++) {
      if (row === 0 && Math.abs(i) === 1) continue;
      const x = i * 4.4 + row * 1.6;
      const z = -avenue - 5.0 - row * 5.5 - ((i * i) % 3) * 0.65;
      const index = i + 4 + row * 5;
      const floors = (habitat === "street" ? 3 : 2) + index % 4;
      const height = 0.85 + floors * 0.88;
      const width = 2.8 + (index % 3) * 0.35;
      const front = z + 1.38;
      const facade = buildingColors[index % buildingColors.length];
      box(root, facade, width, height, 2.76, x, height / 2, z);
      box(root, row ? "#7e9698" : "#a78974", width + 0.16, 0.17, 2.9, x, height + 0.04, z);
      box(root, facade, width * 0.56, 0.45, 1.14, x + width * 0.13, height + 0.28, z - 0.33);
      if (row === 0) {
        box(root, "#60787a", width * 0.66, 0.72, 0.06, x, 0.46, front + 0.02);
        box(root, index % 2 ? theme : "#b77b66", width * 0.78, 0.10, 0.55, x, 0.86, front + 0.19);
      }
      for (let floor = 0; floor < floors; floor++) {
        for (let column = -1; column <= 1; column++) {
          windows.push({
            x: x + column * width * 0.24, y: 1.33 + floor * 0.85, z: front + 0.012,
            color: (index + floor * 7 + column + 3) % 6 === 0 ? "#e2be89" : "#779399",
          });
        }
      }
    }
  }
  const windowMesh = new InstancedMesh(cube, material("#ffffff"), windows.length);
  const transform = new Object3D();
  windows.forEach(({ x, y, z, color }, index) => {
    transform.position.set(x, y, z);
    transform.scale.set(0.41, 0.53, 0.034);
    transform.updateMatrix();
    windowMesh.setMatrixAt(index, transform.matrix);
    windowMesh.setColorAt(index, new Color(color));
  });
  root.add(windowMesh);

  const wheelGeometry = new CylinderGeometry(0.19, 0.19, 0.13, 12);
  const cars = carColors.map((color, index) => {
    const car = new Group();
    const direction = index % 2 === 0 ? 1 : -1;
    const lane = index < 2 ? -avenue : avenue;
    const length = index === 2 ? 2.15 : 1.65;
    box(car, color, length, 0.34, 0.79, 0, 0.31, 0);
    box(car, "#b5d2d1", length * 0.53, 0.27, 0.70, -0.06, 0.60, 0);
    box(car, color, length * 0.50, 0.078, 0.73, -0.09, 0.75, 0);
    for (const side of [-1, 1]) {
      for (const axle of [-0.58, 0.58]) {
        const tire = new Mesh(wheelGeometry, material("#3e4144"));
        tire.rotation.x = Math.PI / 2;
        tire.position.set(axle, 0.20, side * 0.385);
        car.add(tire);
      }
      box(car, "#fff0b3", 0.033, 0.10, 0.14, length / 2 + 0.009, 0.34, side * 0.23);
      box(car, "#ec8068", 0.033, 0.10, 0.14, -length / 2 - 0.009, 0.34, side * 0.23);
    }
    car.rotation.y = direction < 0 ? Math.PI : 0;
    car.position.z = lane + direction * 0.70;
    root.add(car);
    return { car, direction, speed: 2.0 + index * 0.46, offset: extent + [-6, 4, -2, 6][index] * direction };
  });

  const animate = (seconds: number) => {
    for (const { car, direction, speed, offset } of cars) {
      car.position.x = (((seconds * speed + offset) % (extent * 2)) - extent) * direction;
    }
  };
  animate(0);
  return { root, animate };
}
