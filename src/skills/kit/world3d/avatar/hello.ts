import type { ArmAim } from "./rig";

/** How long meeting someone lasts: a surprise, a wave, and back. */
export const HELLO_SECONDS = 2.8;
const SURPRISE = 0.55;

export interface HelloPose {
  /** 0..1 how far into it: what a place blends by (a book sinks to the lap). */
  by: number;
  /** `paw` waves, the other stays down (or on the book). */
  arms: [ArmAim, ArmAim];
  /** Which arm waves: 0 left, 1 right. */
  paw: 0 | 1;
  armsBy: number;
  delight: number;
  talk: number;
  /** Height of the little jump of surprise; for someone without a physics body of their own. */
  hop: number;
}

/** The body turns this far to someone, the head a little more: the child still sees the faces. */
const BODY = 0.55;
const HEAD = 0.4;
const within = (n: number, most: number) => Math.max(-most, Math.min(most, n));
/** Turning `toward` someone (radians from straight ahead): the body's share and the head's. On a seat only the head turns. */
export function turnTo(toward: number, seated = false) {
  const body = seated ? 0 : within(toward, BODY);
  return { body, head: within(toward - body, seated ? 0.95 : HEAD) };
}

/** Someone this far round from the child's eye is behind: turn to them, the back shows the wave well enough. */
const BEHIND = 2.3;
/** The body turns this far from the child's eye to a friend. */
const OPEN = 0.65;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/**
 * For a place seen from any side: how to stand so the child sees both the face and the wave. From the headings to
 * the friend and to the child's eye: the body's heading, how far the friend is from it, and the head's share.
 */
export function openTo(friend: number, eye: number) {
  const round = wrap(friend - eye);
  const yaw = Math.abs(round) > BEHIND ? friend : eye + within(round, OPEN);
  const toward = wrap(friend - yaw);
  return { yaw, toward, head: within(toward, 0.65) };
}

const ease = (n: number) => {
  const k = Math.max(0, Math.min(1, n));
  return k * k * (3 - 2 * k);
};

/** The other paw keeps what it holds (a book, by these arms); only the waving one goes up. */
export const withWave = (arms: readonly ArmAim[], hello: HelloPose): ArmAim[] =>
  arms.map((a, i) => (i === hello.paw ? { x: a.x + (hello.arms[i].x - a.x) * hello.by, z: a.z + (hello.arms[i].z - a.z) * hello.by } : a));

/** "Oh, it's you!": both arms fly up with a hop, then one paw waves with a big smile. The same for Koda and for a friend, standing or on a seat. `toward`: where the other is; the paw on the far side waves, so nobody is hidden behind it. */
export function helloAt(t: number, toward = 0): HelloPose {
  const by = ease(t / 0.22) * (1 - ease((t - HELLO_SECONDS + 0.5) / 0.5));
  const startled = by * (1 - ease((t - SURPRISE) / 0.35));
  const hop = Math.max(0, Math.min(1, t / SURPRISE));
  const speaking = t > 0.5 && t < 1.7 ? Math.abs(Math.sin(t * 9)) * 0.7 : 0;
  const paw = toward > 0 ? 0 : 1;
  const arms = [-1, 1].map((side, i) => i === paw
    ? { x: -0.22, z: side * (1.95 + 0.34 * Math.sin(t * 11) * (1 - startled)) }
    : { x: -0.12 - startled * 0.2, z: side * (0.12 + startled * 1.6) }) as [ArmAim, ArmAim];
  return {
    by,
    arms,
    paw,
    armsBy: by,
    delight: by,
    talk: speaking * by,
    hop: 0.16 * 4 * hop * (1 - hop),
  };
}
