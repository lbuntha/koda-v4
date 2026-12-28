import { axis, solved, turn, type Cube } from "./cube";

const moves = [1,-1,2,-2,3,-3,4,-4,5,-5,6,-6];
const positions = new Map(solved.map(({position},i) => [position.join(), i]));
function encode(cube: Cube) {
  const stickers = Array<string>(54);
  for (const {position,colour} of cube) stickers[positions.get(position.join())!] = String(colour);
  return stickers.join("");
}

// Precompute which source tile fills each destination for a quarter turn.
const permutations = moves.map(move => {
  const permutation = Array<number>(54);
  turn(solved,move).forEach(({position},i) => { permutation[positions.get(position.join())!] = i; });
  return permutation;
});

function nearby(start: string) {
  const paths = new Map<string, number[]>([[start, []]]);
  // Map iteration visits newly inserted entries in breadth-first order.
  for (const [state,path] of paths) {
    if (path.length === 3) break;
    permutations.forEach((permutation,i) => {
      if (moves[i] === -path[path.length-1]) return;
      const next = permutation.map(j => state[j]).join("");
      if (!paths.has(next)) paths.set(next, [...path, moves[i]]);
    });
  }
  return paths;
}

// Two three-turn searches meet in the middle. Only the stickers are needed.
export function solveShortCube(cube: Cube) {
  const goal = nearby(encode(solved));
  let best: number[] | undefined;
  for (const [state,path] of nearby(encode(cube))) {
    const back = goal.get(state);
    if (back && (!best || path.length + back.length < best.length)) {
      best = [...path, ...back.slice().reverse().map(m => -m)];
    }
  }
  return best;
}

export function machinePuzzle(depth = 6) {
  const puzzle: number[] = [];
  while (puzzle.length < depth) {
    const options = moves.filter(m => axis(m) !== axis(puzzle[puzzle.length-1]));
    puzzle.push(options[Math.floor(Math.random()*options.length)]);
  }
  return puzzle;
}
