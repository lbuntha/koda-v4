import { useEffect, useSyncExternalStore } from "react";
import { CoinLedger } from "./coinLedger";
import { useCoins } from "./coins";
import { offeredTo, ShopAPI, useShopTick } from "./shop";
import { useSession } from "./sync";

/** A toy box unlocks a dance on the play mat: the Space one the Robot dance, the Khmer one Romvong. */
export const BONUS_GAMES = {
  robot: "room-chest-space",
  romvong: "room-chest-khmer",
} as const;
export type BonusGame = keyof typeof BONUS_GAMES;
export const bonusGames = Object.keys(BONUS_GAMES) as BonusGame[];
export const bonusFor = (itemId: string) => bonusGames.find(game => BONUS_GAMES[game] === itemId);

// A local wish, never a reservation or a source of ownership.
const key = (learner: string) => `koda_room_goal_v1__${learner}`;
const listeners = new Set<() => void>();
function subscribe(refresh: () => void) {
  listeners.add(refresh);
  window.addEventListener("storage", refresh);
  return () => {
    listeners.delete(refresh);
    window.removeEventListener("storage", refresh);
  };
}

function readGoal(learner: string) {
  try { return localStorage.getItem(key(learner)); }
  catch { return null; }
}

function writeGoal(learner: string, id: string | null) {
  try {
    if (id) localStorage.setItem(key(learner), id);
    else localStorage.removeItem(key(learner));
  } catch { return false; }
  listeners.forEach(refresh => refresh());
  return true;
}

export function useRoomRewards(learner: string) {
  useShopTick();
  const shop = ShopAPI.current();
  const coins = useCoins();
  const session = useSession();
  const age = session?.learnerBirthYear ? new Date().getFullYear() - session.learnerBirthYear : undefined;
  const goalId = useSyncExternalStore(subscribe, () => readGoal(learner), () => null);
  const owned = CoinLedger.ownedIds(learner);
  const enabled = Boolean(learner && shop.enabled && coins.enabled);
  const available = (id: string) => {
    const item = ShopAPI.item(id);
    return enabled && item?.kind === "furniture" && offeredTo(item, age) && !owned.has(id) ? item : null;
  };
  const goal = goalId ? available(goalId) : null;
  const reached = goalId && owned.has(goalId);
  useEffect(() => {
    if (reached && readGoal(learner) === goalId) writeGoal(learner, null);
  }, [learner, goalId, reached]);

  return {
    owned, available, goal, enabled, balance: CoinLedger.balance(learner),
    choose: (id: string | null) => Boolean(learner && (!id || available(id)) && writeGoal(learner, id)),
  };
}
