import { avatarOf } from "../../lib/avatars";
import { useEffect, useRef, useState } from "react";
import { useCoinBalance, type BuyRefusal } from "../../lib/coinLedger";
import { refreshDeploymentRules } from "../../lib/deploymentRules";
import { kodaAvatarId } from "../../lib/kodaAvatarIds";
import {
  availableCharacters, buyItem, inventory, offeredTo, onAStand, ownsItem, starterItems,
  useDressAccess, useShop, useShopTick, wearItem, withStarter, wornItem, type ShopItem,
} from "../../lib/shop";
import { SyncEngine } from "../../lib/sync/engine";
import { useSession } from "../../lib/sync";
import { chooseKodaAvatar, resetStarterAppearance, useKodaAvatar } from "../../lib/useKodaAvatar";
import { outfitFromItems, WEARABLES } from "../../lib/wardrobe";

export const slots = [...WEARABLES, "companion"] as const;
/** Everything with a stand in the 3D shop: what Koda wears, and what Koda rides. */
export type Slot = typeof slots[number] | "ride";
export type Piece = ShopItem & { kind: Slot };
export const hasStand = (it: ShopItem): it is Piece => onAStand(it.kind);
export const canTryOn = (it: ShopItem): it is Piece => hasStand(it) && it.kind !== "ride";
export type ClosetTab = "mine" | "shop";

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine !== false);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine !== false);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return online;
}

/** The saved outfit lives in the learner stores. This screen only keeps IDs for the current visit. `rides`: the 3D shop sells scooters too. */
export function useDressUp(learner: string, start: ClosetTab, initialId?: string, rides = false) {
  const fits = rides ? hasStand : canTryOn;
  const session = useSession();
  const character = useKodaAvatar();
  const shop = useShop();
  useShopTick();
  const online = useOnline();
  const balance = useCoinBalance(learner);
  const age = session?.learnerBirthYear ? new Date().getFullYear() - session.learnerBirthYear : undefined;
  const owns = inventory(learner);
  const pieces = withStarter(learner, shop.items.filter(fits)).filter(fits);
  const mine = pieces.filter(owns);
  // Characters that have never been listed in the shop are still available.
  for (const model of availableCharacters(learner)) {
    if (!mine.some(it => it.kind === "companion" && it.value === model)) {
            mine.push({ id: "model:" + model, kind: "companion", value: model, price: 0, names: avatarOf(model).name });
    }
  }
  const access = useDressAccess(learner);
  const sale = shop.enabled ? pieces.filter(it => !owns(it) && offeredTo(it, age, access)) : [];
  const all = new Map([...sale, ...mine].map(item => [item.id, item]));
  const initial = initialId ? all.get(initialId) : undefined;
  const [view, setView] = useState<ClosetTab>(start);
  const tab = shop.enabled ? view : "mine";
  const items = tab === "shop" ? sale : mine;
  const [category, setCategory] = useState<Slot | "all">("all");
  const [history, setHistory] = useState<string[]>(initial ? [initial.id] : []);
  const [focus, setFocus] = useState<string | undefined>(initial?.id);
  const [review, setReview] = useState<Piece | undefined>(initial && !owns(initial) && online && balance >= initial.price ? initial : undefined);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<BuyRefusal>();
  const [success, setSuccess] = useState<Piece>();
  const pending = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => setSuccess(undefined), 2700);
    return () => window.clearTimeout(timer);
  }, [success]);
  const draft = new Map<Slot, Piece>();
  for (const id of history) {
    const it = all.get(id);
    if (it) draft.set(it.kind, it);
  }
  const selected = items.find(it => it.id === focus);
  const reviewing = review && selected?.id === review.id && review.price === selected.price && tab === "shop";
  useEffect(() => {
    if (review && !reviewing && !paying) {
      setReview(undefined);
      setError(selected ? "price_changed" : "free");
    }
  }, [review, reviewing, paying, selected?.id]);
  const preview = draft.get("companion");
  const avatar = preview ? kodaAvatarId(preview.value) : character;
  const outfit = outfitFromItems([...draft.values()]);
  const equipped = new Map(([...WEARABLES, "ride"] as const).map(slot => [slot, wornItem(learner, slot)?.id]));
  const wearing = (it: Piece) => it.kind === "companion" ? it.value === character : equipped.get(it.kind) === it.id;
  const [group, setGroup] = useState("");
  const groups = (shop.wardrobeCollections ?? []).filter(c => !c.hidden && items.some(it => it.wardrobeCollection === c.id));
  const collection = groups.find(c => c.id === group);
  const visible = collection ? items.filter(it => it.wardrobeCollection === collection.id)
    : category === "all" ? items : items.filter(it => it.kind === category);

  function clearAction() {
    setReview(undefined);
    setSuccess(undefined);
    setError(undefined);
    setFocus(undefined);
  }
  function browse(next: ClosetTab, slot: Slot | "all" = "all") {
    if (pending.current) return;
    clearAction();
    setGroup("");
    setView(next);
    setCategory(slot);
    const part = slot !== "all" ? draft.get(slot) : undefined;
    if (part) setFocus(part.id);
  }
  function pick(id: string) {
    const slot = slots.find(s => s === id);
    if (!slot || review) return;
    const other = tab === "shop" ? mine : sale;
    const switchTab = !items.some(it => it.kind === slot) && other.some(it => it.kind === slot);
    browse(switchTab ? tab === "shop" ? "mine" : "shop" : tab, slot);
  }
  function select(it: Piece) {
    if (pending.current) return;
    clearAction();
    setFocus(it.id);
    if (draft.get(it.kind)?.id !== it.id) setHistory([...history, it.id]);
  }
  /** Try one thing on from anywhere (a stand in the 3D shop), the child's own or for sale. */
  function choose(it: Piece) {
    if (pending.current) return;
    setGroup("");
    setView(owns(it) ? "mine" : "shop");
    setCategory(it.kind);
    select(it);
  }
  function undo() {
    if (!history.length || pending.current) return;
    const previous = history.slice(0, -1);
    setHistory(previous);
    clearAction();
    setFocus(previous.at(-1));
  }
  function equip(it: Piece, remove = false) {
    if (it.kind === "companion") chooseKodaAvatar(kodaAvatarId(it.value), learner);
    else wearItem(learner, it.kind, remove ? null : it);
    setHistory(ids => ids.filter(id => all.get(id)?.kind !== it.kind));
    clearAction();
    setFocus(it.id);
  }
  function reset() {
    resetStarterAppearance(learner);
    setHistory([]);
    clearAction();
  }
  async function confirm() {
    if (!reviewing || !review || pending.current || !online || balance < review.price) return;
    pending.current = true;
    setPaying(true);
    setError(undefined);
    try {
      let why = await buyItem(learner, review);
      // A lost response may follow a committed debit. Reconcile before allowing another tap.
      if (why === "offline" || why === "owned" || why === "failed") {
        await SyncEngine.pull().catch(() => undefined);
        if (ownsItem(learner, review)) why = null;
      }
      if (why === "price_changed" || why === "free") await refreshDeploymentRules();
      if (!mounted.current) return;
      setReview(undefined);
      if (why) {
        setError(why);
        return;
      }
      equip(review);
      setHistory([]);
      setSuccess(review);
      setView("mine");
      setGroup("");
      setCategory("all");
    } finally {
      pending.current = false;
      if (mounted.current) setPaying(false);
    }
  }
  return {
    shopOpen: shop.enabled, canReset: starterItems(learner).length > 0, tab, category, items, visible,
    balance, online, avatar, outfit, draft, wearing, selected, reviewing, paying, error, success,
    groups, collection, browseGroup(id: string) { browse(tab); setGroup(id); },
    sale, mine, choose, browse, pick, select, undo, equip, reset, confirm,
    review: () => { setError(undefined); setReview(selected); },
    cancel: () => { if (!pending.current) setReview(undefined); },
  };
}
