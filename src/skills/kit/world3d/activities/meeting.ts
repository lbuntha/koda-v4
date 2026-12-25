import type { Actor } from "../avatar/actor";
import { HELLO_SECONDS, helloAt, openTo, turnTo, type HelloPose } from "../avatar/hello";

/**
 * Koda meets someone they know: notices them, a hop of surprise, turns to them
 * (never the back to the child) and waves, and they answer. For any place with friends in it (library, Shop,
 * …): give it who is here each frame and draw the pose it answers with.
 *
 * - Someone new on this floor: one hello across the room, for all of them at once.
 * - Someone Koda has come to stand or sit by: a hello of their own.
 * Never while Koda walks or is busy, and a new errand ends it at once.
 */
export interface Met { id: string; x: number; z: number; floor: number }
export interface MeetingNow {
  floor: number;
  /** Koda has nothing else to do (not on the stairs, not reaching for a book). */
  free: boolean;
  /** Hellos across the room too; false = only to someone right beside (the child is looking at something). */
  far: boolean;
  /** On a seat: only the head turns, and no hop. */
  seated?: boolean;
  /** Where the child looks from, for a place seen from any side: Koda turns so the child sees the face and the wave. */
  eye?: { x: number; z: number };
}

/** Right beside; and across the room. */
const BESIDE = 1.75;
const ACROSS = 8;
/** Seconds before the same friend is greeted from beside again. */
const AGAIN = 60;
/** Gone this long and back is a new hello; a shorter gap is only a weak internet. */
const GONE = 20;
/** Koda stands still this long first: arriving is finished. */
const SETTLED = 0.4;
/** The friend notices a moment later; the next one a little after. */
const ANSWER = 0.55;
/** So many answer at once: each is a full Koda while waving. */
const ANSWERS = 3;
const HOP = 2.1;

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export function createMeeting({ koda, motion, onMeet, onAnswer, onEnd }: {
  koda: Actor;
  motion: boolean;
  /** Koda says hello to these (more than one: across the room). */
  onMeet(ids: readonly string[]): void;
  /** This one waves back, to Koda here. */
  onAnswer(id: string, koda: { x: number; z: number }): void;
  onEnd(): void;
}) {
  /** Who was greeted, and when they were last here. */
  const seen = new Map<string, number>();
  const near = new Map<string, number>();
  let clock = 0;
  let still = 0;
  let heading = 0;
  let asked: string | null = null;
  let now: { ids: string[]; t: number; answered: number; toward: number; head: number } | null = null;

  /** Stopped with someone to greet; the hello is about to start. */
  let due = false;

  /** Who to greet from here: one right beside (or tapped), or everyone new across the room. */
  const whom = (pose: { x: number; z: number }, people: readonly Met[], floor: number, far: boolean) => {
    const here = people.filter((p) => p.floor === floor)
      .map((p) => ({ ...p, away: Math.hypot(p.x - pose.x, p.z - pose.z) })).sort((a, b) => a.away - b.away);
    const beside = here.find((p) => p.id === asked) ?? here.find((p) => p.away < BESIDE && clock - (near.get(p.id) ?? -Infinity) > AGAIN);
    return beside ? [beside] : far ? here.filter((p) => !seen.has(p.id) && p.away < ACROSS) : [];
  };

  const stop = () => {
    due = false;
    if (!now) return;
    now = null;
    koda.attend(null);
    onEnd();
  };

  return {
    /** The child tapped this friend: say hello again, if Koda can. */
    greet(id: string) {
      asked = id;
    },
    stop,
    /** A hello is on, or about to start: what a place wants to show can wait for it. */
    busy: () => due || now !== null,
    /** Each frame, after Koda's own step. The pose to lay over Koda's, and how far the head turns; null: nobody to greet. */
    update(dt: number, people: readonly Met[], { floor, free, far, seated = false, eye }: MeetingNow): (HelloPose & { headTurn: number }) | null {
      clock += dt;
      const pose = koda.pose();
      still = pose.speed < 0.05 && Math.abs(wrap(pose.yaw - heading)) < 0.01 ? still + dt : 0;
      heading = pose.yaw;
      for (const [id, last] of seen) {
        if (people.some((p) => p.id === id)) seen.set(id, clock);
        else if (clock - last > GONE) {
          seen.delete(id);
          near.delete(id);
        }
      }
      if (now && (!free || pose.speed > 0.05)) stop();
      due = false;
      if (!now && free && pose.speed < 0.05) {
        const met = whom(pose, people, floor, far);
        const settled = still > SETTLED;
        due = met.length > 0 && !settled;
        if (settled) asked = null;
        if (settled && met.length) {
          for (const p of met) {
            seen.set(p.id, clock);
            if (p.away < BESIDE) near.set(p.id, clock);
          }
          const friend = Math.atan2(met[0].x - pose.x, met[0].z - pose.z);
          const toward = wrap(friend - pose.yaw);
          const { body, head } = turnTo(toward, seated);
          const stand = eye && !seated ? openTo(friend, Math.atan2(eye.x - pose.x, eye.z - pose.z)) : { yaw: pose.yaw + body, toward, head };
          now = { ids: met.map((p) => p.id), t: 0, answered: 0, toward: stand.toward, head: stand.head };
          if (motion && !seated) {
            koda.attend(stand.yaw);
            koda.jump(HOP);
          }
          onMeet(now.ids);
        }
      }
      if (!now) return null;
      now.t += dt;
      while (now.answered < Math.min(ANSWERS, now.ids.length) && now.t > ANSWER + now.answered * 0.25) onAnswer(now.ids[now.answered++], { x: pose.x, z: pose.z });
      if (now.t >= HELLO_SECONDS) {
        stop();
        return null;
      }
      if (!motion) return null;
      const hello = helloAt(now.t, now.toward);
      return { ...hello, headTurn: now.head * hello.by };
    },
  };
}
export type Meeting = ReturnType<typeof createMeeting>;
