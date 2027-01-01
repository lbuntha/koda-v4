// CSS coordinates: right, down, towards the viewer. A signed face number
// denotes a clockwise (+) or anticlockwise (-) turn seen from outside.
// Colour ids; the words shown for them live in locales/.
export const names = ["red", "orange", "purple", "white", "blue", "green"];
export const colours = ["#fa4261", "#ff9134", "#c19aff", "#f8fafc", "#389aff", "#22d398"];
export const axis = (move: number) => Math.floor((Math.abs(move) - 1) / 2);
export const side = (move: number) => Math.abs(move) % 2 ? 1 : -1;

export const solved = names.flatMap((_, i) => Array.from({ length: 9 }, (_, j) => {
  // Sticker centres use ±3 on the normal axis, and -2, 0, 2 in the face.
  const position = [j % 3 * 2 - 2, Math.floor(j / 3) * 2 - 2];
  position.splice(axis(i + 1), 0, side(i + 1) * 3);
  return { position, colour: i };
}));
export type Cube = typeof solved;
export const inLayer = (p: number[], move: number) => p[axis(move)] * side(move) >= 2;

export function turn(cube: Cube, move: number): Cube {
  const a = (axis(move) + 1) % 3;
  const b = (axis(move) + 2) % 3;
  const direction = side(move) * Math.sign(move);
  return cube.map(sticker => {
    const p = sticker.position;
    if (!inLayer(p, move)) return sticker;
    const position = [...p];
    position[a] = -direction * p[b];
    position[b] = direction * p[a];
    return { ...sticker, position };
  });
}

export function face(p: number[]) {
  const normal = p.findIndex(v => Math.abs(v) === 3);
  return normal * 2 + (p[normal] < 0 ? 1 : 0);
}

export function matched(cube: Cube) {
  return names.filter((_, i) => cube.every(s => s.colour !== i || face(s.position) === i)).length;
}

// Each column starts with a different, visible outer face.
const sequences = [[1,-4,5,2,-3], [-5,1,4,-6,2], [4,5,-1,3,-5]];
export function scramble(depth: number, index: number) {
  return sequences[(index - 1) % sequences.length].slice(0, Math.max(1, Math.min(5, depth)));
}

// Where a direction in the cube points on the screen.
function onScreen([a, b, c]: number[], pitch: number, yaw: number) {
  const x = pitch * Math.PI / 180, y = yaw * Math.PI / 180;
  return [a*Math.cos(y) + c*Math.sin(y), b*Math.cos(x) - (c*Math.cos(y) - a*Math.sin(y))*Math.sin(x)];
}

/** Whether a swipe runs along a middle layer, which never turns here. */
export function alongMiddle(p: number[], dx: number, dy: number, pitch: number, yaw: number) {
  const i = p.indexOf(0);
  if (i < 0) return false;
  const along = [0, 0, 0];
  along[(i+1)%3] = -p[(i+2)%3];
  along[(i+2)%3] = p[(i+1)%3];
  // Only the part that lies in the face: the sticker itself faces out.
  const normal = p.findIndex(v => Math.abs(v) === 3);
  along[normal] = 0;
  const [u,w] = onScreen(along, pitch, yaw);
  return Math.abs(u*dx + w*dy) > Math.hypot(dx,dy) * Math.hypot(u,w) * .65;
}

// Each face's own "up" and "right", as its tiles are laid on the cube.
const UP = [[0,-1,0],[0,-1,0],[0,0,1],[0,0,-1],[0,-1,0],[0,-1,0]];
const RIGHT = [[0,0,-1],[0,0,1],[1,0,0],[1,0,0],[1,0,0],[-1,0,0]];
/** The quarter turn that keeps a letter on this face readable from where the child stands. */
export function upright(f: number, { pitch, yaw }: { pitch: number; yaw: number }) {
  const up = onScreen(UP[f], pitch, yaw)[1], right = onScreen(RIGHT[f], pitch, yaw)[1];
  const heights = [-up, -right, up, right];
  return heights.indexOf(Math.max(...heights)) * 90;
}

// Project the two possible tangents of a sticker onto the screen and
// pick the outer layer whose motion agrees with the swipe.
export function swipe(p: number[], dx: number, dy: number, pitch: number, yaw: number) {
  const x = pitch * Math.PI / 180, y = yaw * Math.PI / 180;
  let best = Math.hypot(dx, dy) * .65, move = 0;
  p.forEach((v, i) => {
    if (Math.abs(v) !== 2) return;
    const tangent = [0, 0, 0];
    tangent[(i+1)%3] = -p[(i+2)%3];
    tangent[(i+2)%3] = p[(i+1)%3];
    const [a,b,c] = tangent;
    const u = a*Math.cos(y) + c*Math.sin(y);
    const w = b*Math.cos(x) - (c*Math.cos(y) - a*Math.sin(y))*Math.sin(x);
    const score = (u*dx + w*dy) / Math.hypot(u,w);
    if (Math.abs(score) > best) {
      best = Math.abs(score);
      move = (2*i + (v > 0 ? 1 : 2)) * Math.sign(score*v);
    }
  });
  return move;
}
