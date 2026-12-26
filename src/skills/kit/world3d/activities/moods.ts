import type { MascotState } from "../../../../lib/kodaFace";
import type { Actor } from "../avatar/actor";
import type { DanceMove } from "./dance";

/** Koda's mood from a panel (a right answer, thinking…), wherever Koda stands. */
export function showMood(koda: Actor, state: MascotState, motion: boolean): void {
  koda.talk(state === "speaking");
  if (!motion) return;
  if (state === "celebrating") void koda.cheer(1.2);
  else if (state === "thinking") koda.think(1.6);
  else if (state === "listening") void koda.nod();
}

/** One move of a dance, on the spot. */
export function danceMove(koda: Actor, move: DanceMove): void {
  if (move === "jump") koda.jump();
  else if (move === "wave") void koda.waveHello(1.2);
  else if (move === "spin") void koda.spin();
  else if (move === "stretch") void koda.wakeStretch();
  else if (move === "cheer") void koda.cheer(1.2);
  else if (move === "nod") void koda.nod();
  else {
    koda.point(true);
    window.setTimeout(() => koda.point(false), 1200);
  }
}
