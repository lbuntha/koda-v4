import { names } from "../cube";
import { tCube } from "./i18n";

export const describeMove = (m: number) =>
  tCube(m > 0 ? "move.clockwise" : "move.anticlockwise", { colour: tCube(`colours.${names[Math.abs(m)-1]}`) });
export const showSeconds = (ms: number) => tCube("seconds", { n: (ms/1000).toFixed(2) });
