export type Habitat = "market" | "garden" | "shore" | "street" | "room";
export const things = {
  apple: { symbol: "🍎", color: "#e64048" },
  flower: { symbol: "🌷", color: "#f25d85" },
  shell: { symbol: "🐚", color: "#ed9965" },
  ball: { symbol: "🏀", color: "#ff8a40" },
  cup: { symbol: "🥤", color: "#f3b636" },
  book: { symbol: "📘", color: "#4c6bd7" },
  egg: { symbol: "🥚", color: "#f8d7a2" },
  cone: { symbol: "🚧", color: "#f88035" },
  parcel: { symbol: "📦", color: "#bd814c" },
  leaf: { symbol: "🍂", color: "#da741e" },
} as const;
export type Thing = keyof typeof things;

interface Stop {
  id: string;
  habitat: Habitat;
  thing: Thing;
  total: number;
  size: number;
  theme: string;
}

export const stops = [
  { id: "fruitStand", habitat: "market", thing: "apple", total: 3, size: 3, theme: "#e96952" },
  { id: "flowerGarden", habitat: "garden", thing: "flower", total: 4, size: 3, theme: "#c85284" },
  { id: "beach", habitat: "shore", thing: "shell", total: 5, size: 4, theme: "#1599ac" },
  { id: "playground", habitat: "street", thing: "ball", total: 6, size: 5, theme: "#685fc4" },
  { id: "cafe", habitat: "market", thing: "cup", total: 7, size: 4, theme: "#d97433" },
  { id: "library", habitat: "room", thing: "book", total: 8, size: 4, theme: "#685497" },
  { id: "farm", habitat: "garden", thing: "egg", total: 9, size: 4, theme: "#b96540" },
  { id: "crossing", habitat: "street", thing: "cone", total: 10, size: 6, theme: "#7583b4" },
  { id: "postOffice", habitat: "room", thing: "parcel", total: 11, size: 5, theme: "#497aa1" },
  { id: "park", habitat: "garden", thing: "leaf", total: 12, size: 5, theme: "#a36d37" },
  { id: "pier", habitat: "shore", thing: "cup", total: 13, size: 5, theme: "#2c85a2" },
  { id: "sportsCourt", habitat: "street", thing: "ball", total: 14, size: 7, theme: "#626eb1" },
  { id: "bakery", habitat: "market", thing: "egg", total: 15, size: 5, theme: "#c77b47" },
  { id: "classroom", habitat: "room", thing: "book", total: 16, size: 5, theme: "#4a8c81" },
  { id: "orchard", habitat: "garden", thing: "apple", total: 18, size: 5, theme: "#658b43" },
] as const satisfies readonly Stop[];

export interface Square { x: number; z: number }
export interface Findable extends Square { id: number }
export interface Maze {
  grid: boolean[][];
  start: Square;
  findables: Findable[];
}

export const directions = {
  up: { x: 0, z: -1 },
  left: { x: -1, z: 0 },
  down: { x: 0, z: 1 },
  right: { x: 1, z: 0 },
} as const;
export type Direction = keyof typeof directions;
const same = (a: Square, b: Square) => a.x === b.x && a.z === b.z;

function shuffled<T>(items: T[], random: () => number): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

export function buildMaze(stop: Stop, random = Math.random): Maze {
  const width = stop.size * 2 + 1;
  const grid = Array.from({ length: width }, () => Array<boolean>(width).fill(false));
  const start = { x: Math.floor(stop.size / 2) * 2 + 1, z: width - 2 };
  const rooms: Square[] = [];
  const visit = ({ x, z }: Square) => {
    grid[z][x] = true;
    rooms.push({ x, z });
    for (const delta of shuffled(Object.values(directions), random)) {
      const next = { x: x + delta.x * 2, z: z + delta.z * 2 };
      if (!grid[next.z] || grid[next.z][next.x] !== false) continue;
      grid[z + delta.z][x + delta.x] = true;
      visit(next);
    }
  };
  visit(start);

  // Open occasional shortcuts to keep a search from requiring a long backtrack.
  const shortcuts = rooms.flatMap(({ x, z }) =>
    [{ x: x + 1, z }, { x, z: z + 1 }].filter((wall) => {
      const other = { x: wall.x + (wall.x - x), z: wall.z + (wall.z - z) };
      return grid[wall.z][wall.x] === false && grid[other.z]?.[other.x];
    }),
  );
  for (const gate of shuffled(shortcuts, random).slice(0, stop.size - 1)) grid[gate.z][gate.x] = true;

  const total = Math.max(2, stop.total - Math.floor(random() * 2));
  const candidates = shuffled(rooms.filter((room) => !same(room, start)), random);
  const findables = candidates.slice(0, total).map((room, id) => ({ ...room, id }));
  return { grid, start, findables };
}

export function stepIn(maze: Maze, position: Square, direction: Direction): Square {
  const delta = directions[direction];
  const next = { x: position.x + delta.x, z: position.z + delta.z };
  return maze.grid[next.z]?.[next.x] ? next : position;
}

export function answerChoices(total: number, random = Math.random): number[] {
  const first = Math.max(1, total - Math.floor(random() * 4));
  return Array.from({ length: 4 }, (_, index) => first + index);
}
