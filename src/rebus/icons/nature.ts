/** Sky, weather, plants and the ground: the natural world. */

import { PAL as P, circle, cloud, ellipse, line, path, rays, rect } from "./draw";

export const NATURE: Record<string, string> = {
  sun: rays(32, 32, 17, 27, 8, P.orange, 4) + circle(32, 32, 12, P.orange) + circle(32, 32, 7, P.peach),
  moon: path("M40 8C26 10 16 21 16 34c0 13 10 23 24 24 6 0 11-2 15-5C41 53 32 44 32 33 32 22 35 13 40 8z", P.lav, P.violet),
  star: path("M32 6l7.6 17.4 18.8 1.8-14.2 12.5 4.2 18.5L32 46.6 15.6 56.2l4.2-18.5L5.6 25.2l18.8-1.8z", P.orange),
  cloud: cloud(P.soft) + rect(22, 42, 24, 6, P.mid, 3) ,
  rain: cloud(P.soft, -6) + line("M20 46l-3 8M32 46l-3 8M44 46l-3 8", P.sky, 4),
  snow: line("M32 8v48M11 20l42 24M11 44l42-24", P.sky, 4) + circle(32, 32, 5, P.ice, P.sky),
  wind: line("M8 22h30c8 0 8-10 0-10", P.mid, 4) + line("M8 34h40c8 0 8 10 0 10", P.sky, 4) + line("M8 46h22", P.soft, 4),
  fire: path("M32 6c2 10 14 16 14 32a14 14 0 0 1-28 0c0-8 5-11 7-17 4 3 5 6 5 9 4-6 5-14 2-24z", P.deepOrange) + path("M32 28c1 6 8 9 8 17a8 8 0 0 1-16 0c0-5 4-7 5-11 2 2 3 4 3 5z", P.peach),
  water:
    path("M5 26c9 0 9-5 18-5s9 5 18 5 9-5 18-5v26c0 5-4 8-9 8H14c-5 0-9-3-9-8z", P.sky, P.blue) +
    line("M12 35c6 0 7-4 13-4s8 4 14 4 8-4 13-4M12 45c6 0 7-4 13-4s8 4 14 4 8-4 13-4", P.white, 3) +
    line("M19 11l3 4M33 7v7M47 11l-3 4", P.blue, 3),
  ice: rect(12, 12, 40, 40, P.ice, 8, P.sky) + line("M20 22l10-4", P.white, 4),
  earth: circle(32, 32, 24, P.sky) + path("M18 20c6-4 12-2 14 4s-6 8-10 12-8-2-4-16zM38 36c6-2 12 2 10 8s-10 8-14 4 0-10 4-12z", P.green),
  tree: rect(28, 36, 8, 20, P.brown, 2) + circle(32, 24, 16, P.green) + circle(22, 30, 10, P.darkGreen) + circle(42, 30, 10, P.darkGreen),
  pine: rect(29, 46, 6, 10, P.brown, 1) + path("M32 6L16 28h8L12 44h40L40 28h8z", P.darkGreen),
  plant: line("M32 56V30", P.darkGreen, 4) + path("M32 34C20 36 14 28 14 20c10 0 18 4 18 14z", P.green) + path("M32 30c10 0 18-6 18-16-10 0-18 6-18 16z", P.emerald) + path("M20 56l4-8h16l4 8z", P.brown),
  flower: line("M32 34v22", P.darkGreen, 4) + ellipse(32, 14, 7, 9, P.rose) + ellipse(32, 14, 7, 9, P.rose).replace("<ellipse", '<ellipse transform="rotate(72 32 24)"') + ellipse(32, 14, 7, 9, P.rose).replace("<ellipse", '<ellipse transform="rotate(144 32 24)"') + ellipse(32, 14, 7, 9, P.pink).replace("<ellipse", '<ellipse transform="rotate(216 32 24)"') + ellipse(32, 14, 7, 9, P.pink).replace("<ellipse", '<ellipse transform="rotate(288 32 24)"') + circle(32, 24, 6, P.orange),
  leaf: path("M12 52C10 28 26 10 54 10c0 28-14 44-34 42z", P.green) + line("M14 50L40 24", P.darkGreen, 3),
  sea: path("M4 24c6-6 12-6 18 0s12 6 18 0 12-6 20 0v32H4z", P.sky) + path("M4 38c6-6 12-6 18 0s12 6 18 0 12-6 20 0v18H4z", P.blue),
  sand: path("M4 54c10-2 14-24 28-24s18 22 28 24z", P.tan) + line("M18 48c4-2 6-6 8-10M40 46c3-2 5-4 6-8", P.brown, 2),
  stone: path("M10 46c0-14 8-26 22-26s22 8 22 22c0 8-4 12-10 12H20c-6 0-10-2-10-8z", P.mid) + path("M20 32c4-6 10-8 16-6", P.soft, P.soft),
  thunder: path("M36 4L14 36h14l-6 24 26-34H34z", P.violet, P.indigo),
  storm: cloud(P.mid, -6) + path("M34 38l-10 14h8l-4 10 14-16h-8z", P.violet),
  light:
    path("M25 26L56 11v42L25 38z", P.peach) +
    line("M30 29l22-8M30 35l22 8", P.deepOrange, 2.5) +
    rect(4, 26, 15, 12, P.indigo, 3, P.navy) +
    path("M17 26l8-5v22l-8-5z", P.violet, P.navy) +
    line("M25 24v16", P.deepOrange, 3),
  space: circle(32, 32, 14, P.violet) + ellipse(32, 32, 26, 7, "none", P.orange).replace('fill="none"', 'fill="none" transform="rotate(-20 32 32)"') + circle(10, 12, 2, P.orange) + circle(54, 14, 2, P.orange) + circle(52, 52, 2, P.orange),
  bow: path("M32 32L10 18v28zM32 32l22-14v28z", P.rose) + circle(32, 32, 7, P.darkRed) + path("M28 38l-8 18M36 38l8 18", P.darkRed, P.darkRed),
  quake: rect(4, 34, 24, 22, P.brown, 2) + rect(36, 38, 24, 18, P.brown, 2) + line("M28 34l-3 8 6 4-4 10", P.ink, 3) + line("M10 20l-4 0M54 20h4M12 12l-4-4M52 12l4-4", P.orange, 3),
  land:
    path("M4 30c10 0 12-9 23-9 12 0 15 6 33 6v25H4z", P.brown, P.darkBrown) +
    path("M4 30c10 0 12-9 23-9 12 0 15 6 33 6v10c-17 0-23-6-33-6-9 0-13 9-23 9z", P.green, P.darkGreen) +
    line("M22 22l-4-6M23 22v-9M24 22l4-6M43 26l3-6", P.darkGreen, 3) +
    line("M14 45h6M32 41h5M46 46h7", P.tan, 2.5),
  hail: cloud(P.mid, -8) + circle(22, 50, 4, P.ice, P.sky) + circle(34, 56, 4, P.ice, P.sky) + circle(46, 48, 4, P.ice, P.sky),
  shell: path("M32 54C12 52 6 34 14 22c6-8 30-8 36 0 8 12 2 30-18 32z", P.pink, P.rose) + line("M32 54V24M32 54L18 26M32 54l14-28M32 54L12 34M32 54l20-20", P.rose, 2),
  weed: line("M20 58c-10-10 10-14 0-24s8-14 0-24", P.emerald, 4) + line("M34 58c-10-10 10-14 0-24s8-14 0-24", P.green, 4) + line("M48 58c-8-8 8-12 0-20s6-12 0-20", P.darkGreen, 4),
  wood: rect(8, 24, 40, 24, P.brown, 4) + ellipse(48, 36, 8, 12, P.tan, P.brown) + ellipse(48, 36, 3, 5, P.brown) + line("M14 30h22M14 42h22", P.darkBrown, 2),
  pole: rect(28, 6, 8, 52, P.red, 2) + path("M28 16l8-4v6l-8 4zM28 30l8-4v6l-8 4zM28 44l8-4v6l-8 4z", P.white),
  hole: ellipse(32, 44, 24, 10, P.darkBrown) + ellipse(32, 42, 18, 6, P.ink) + path("M6 44c0-6 8-8 12-8", P.brown, P.brown),
  // A round hay roll, with its spiral of straw and a few stalks poking out.
  hay:
    ellipse(32, 57, 20, 3.5, P.pale) +
    circle(32, 32, 22, P.peach, P.brown) +
    line("M32 24a8 8 0 1 0 8 8", P.deepOrange, 2) +
    line("M32 16a16 16 0 1 0 16 16", P.deepOrange, 2) +
    line("M32 29a3 3 0 1 0 3 3", P.deepOrange, 2) +
    line("M9 20l-5-3M8 44l-5 3M55 20l5-3M56 44l5 3M32 9v-5M20 53l-2 5M44 53l2 5", P.peach, 2.6),
};
