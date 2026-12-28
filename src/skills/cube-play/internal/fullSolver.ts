import Engine from "../../../vendor/cubejs/engine.js";
import { matched, turn, type Cube } from "../cube";
import { facelets, parseMoves } from "./notation";

let ready = false;
export function solveFullCube(cube: Cube) {
  if (!ready) {
    Engine.initSolver();
    ready = true;
  }
  const started = performance.now();
  const path = matched(cube) === 6 ? [] : parseMoves(Engine.fromString(facelets(cube)).solve());
  const searchMs = performance.now()-started;
  if (matched(path.reduce(turn,cube)) !== 6) throw new Error("Invalid solution");
  return {path, searchMs};
}
