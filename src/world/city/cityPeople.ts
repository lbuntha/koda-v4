import { KODA_AVATAR_IDS } from "../../lib/kodaAvatarIds";
import { AVATAR_CLOTHES } from "../../skills/kit/world3d/avatar/clothes";
import { loadWalkerMold, type Walker, type WalkerLook, type WalkerMold } from "../../skills/kit/world3d/avatar/walker";
import { lowMemoryDevice } from "../../skills/kit/world3d/perf";

/** Who walks about the City: the same Kodas a child can be, some dressed their own way. */
const DRESSED: readonly WalkerLook[] = [
  { avatar: "srey" },
  { avatar: "bunny", outfit: { top: "#0ea5e9", topStyle: "stripes", pants: "#4338ca", pantsStyle: "shorts" } },
  { avatar: "dara" },
  { avatar: "fox", outfit: { top: "#16a69b", topStyle: "hoodie", pants: "#334155", pantsStyle: "track" } },
  { avatar: "maya" },
  { avatar: "julliana" },
  { avatar: "bear", outfit: { hat: "#ec4899", hatStyle: "bow", top: "#f472b6", topStyle: "jacket" } },
  { avatar: "ethan" },
  { avatar: "jutta" },
  { avatar: "penguin", outfit: { hat: "#e11d48", hatStyle: "beanie" } },
  { avatar: "owl", outfit: { glasses: "#29204f", glassesStyle: "round", top: "#7c3aed", topStyle: "jacket" } },
  { avatar: "lime" },
  { avatar: "bunny", outfit: { hat: "#7c3aed", hatStyle: "cap", top: "#a78bfa", topStyle: "hoodie", pants: "#312e81" } },
  { avatar: "violet" },
  { avatar: "bear", outfit: { top: "#10b981", topStyle: "stripes", pants: "#1e3a8a", pantsStyle: "cargo" } },
  { avatar: "fox", outfit: { hat: "#0891b2", hatStyle: "sunhat", top: "#e11d48", topStyle: "stripes", pants: "#1e3a8a", pantsStyle: "shorts" } },
];
/** Everybody: an avatar added to `avatars.ts` walks here too, with no row of its own needed. */
export const CITY_LOOKS: readonly WalkerLook[] = [...DRESSED, ...KODA_AVATAR_IDS.filter((id) => !DRESSED.some((l) => l.avatar === id)).map((avatar) => ({ avatar }))];

/** The first looks only on a phone with little memory: four models at most. */
export const looksFor = (small = lowMemoryDevice()): readonly WalkerLook[] => (small ? CITY_LOOKS.slice(0, 4) : CITY_LOOKS);

/** The colour of somebody still loading. */
export const farColour = ({ avatar, outfit }: WalkerLook): string => outfit?.top ?? AVATAR_CLOTHES[avatar].suit;

/** Loads looks one at a time, so the street never stutters under several models at once. */
export function cityPeople(three: typeof import("three"), load = loadWalkerMold) {
  const gone = new AbortController();
  const molds = new Map<WalkerLook, Promise<WalkerMold | null>>();
  let line: Promise<unknown> = Promise.resolve();
  const moldOf = (look: WalkerLook) => {
    let mold = molds.get(look);
    if (!mold) {
      mold = line.then(() => (gone.signal.aborted ? null : load(three, look, gone.signal))).catch(() => null);
      molds.set(look, mold);
      line = mold;
    }
    return mold;
  };
  return {
    /** A Koda with this look; null offline without the model, or after leaving. */
    async dress(look: WalkerLook): Promise<Walker | null> {
      const mold = await moldOf(look);
      return gone.signal.aborted ? null : mold?.make() ?? null;
    },
    dispose() {
      gone.abort();
      for (const mold of molds.values()) void mold.then((m) => m?.dispose());
    },
  };
}
