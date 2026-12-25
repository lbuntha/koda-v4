import type { Object3D } from "three";
import type { Actor } from "../../skills/kit/world3d/avatar/actor";
import { createMeeting } from "../../skills/kit/world3d/activities/meeting";
import type { cityLabels } from "../city/cityLabels";

export const FRIEND_TONE = "#7c3aed";

/** What is said when Koda and a buddy meet. */
export interface Greeting {
  one(name: string): string;
  /** To several at once. */
  all: string;
  back: string;
  onMeet?(): void;
  /** A hello starts or ends: a card over the two of them can wait for it. */
  onBusy?(busy: boolean): void;
}

/** A buddy as drawn here: whose hello it is, where their words go, and how they wave back. */
export interface Greeted {
  name: string;
  tag?: Object3D;
  /** Wave to Koda, who stands here. */
  answer(koda: { x: number; z: number }): void;
}

/**
 * Koda and a buddy say hello, wherever they meet (library, Shop, City): the
 * meeting itself is `createMeeting`; this adds the words over both heads.
 */
export function createFriendHello({ koda, me, motion, labels, height, person }: {
  koda: Actor;
  /** Koda as drawn: what Koda says hangs above it, this high. */
  me: Object3D;
  height: number;
  motion: boolean;
  labels: ReturnType<typeof cityLabels>;
  /** Who this is; undefined once they left or before they are drawn. */
  person(id: string): Greeted | undefined;
}) {
  let words: Greeting | undefined;
  let mine: Object3D | null = null;
  const answered = new Set<Object3D>();
  let busy = false;
  const tell = (now: boolean) => {
    if (now === busy) return;
    busy = now;
    words?.onBusy?.(now);
  };
  const meeting = createMeeting({
    koda,
    motion,
    onMeet(ids) {
      const first = person(ids[0]);
      if (!words || !first) return;
      mine = labels.add(ids.length > 1 ? words.all : words.one(first.name), FRIEND_TONE, height);
      me.add(mine);
      words.onMeet?.();
    },
    onAnswer(id, at) {
      const friend = person(id);
      if (!friend) return;
      friend.answer(at);
      if (!friend.tag || !words) return;
      labels.say(friend.tag, words.back);
      answered.add(friend.tag);
    },
    onEnd() {
      if (mine) labels.remove(mine);
      mine = null;
      for (const tag of answered) labels.say(tag, null);
      answered.clear();
    },
  });
  return {
    say: (greeting?: Greeting) => void (words = greeting ?? words),
    /** Koda's words are up. */
    speaking: () => mine !== null,
    greet: meeting.greet,
    update(...now: Parameters<typeof meeting.update>) {
      const pose = meeting.update(...now);
      tell(meeting.busy());
      return pose;
    },
    stop() {
      meeting.stop();
      tell(false);
    },
  };
}
