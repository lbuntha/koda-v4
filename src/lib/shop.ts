/**
 * The coin shop: what a child can spend coins on.
 *
 * Two halves, like the coin rule:
 *
 *   - **Kinds** (here, in code): what an item *does*. A streak freeze is used
 *     up; a frame, clothes or a scooter is kept and worn. Adding a kind later
 *     is one entry in `KINDS` and one way to draw it.
 *   - **The catalogue** (`ShopAPI`, a deployment rule): which items are for
 *     sale, at what price, under what name, for which ages. The owner edits it
 *     in Admin → Shop; these defaults ship with the app and work offline.
 *
 * What a child owns lives in their coin record (`coinLedger.ts`), so buying
 * works offline and every device agrees. Design: docs/superpowers/plans/
 * 2026-12-08-coin-shop.md.
 */

import { HOUSE_ITEMS } from "./houseParts";
import cuteGoods from "../../server/app/cute_goods.json";
import { RIDE_ITEMS } from "./rideGoods";
import { WEAR_ITEMS } from "./wearGoods";
import { sanitiseStore, type StoreDesign } from "./storeDesign";
import { KODA_AVATAR_IDS, type KodaAvatarId } from "./kodaAvatarIds";
import { WEARABLES, isWearable, wearableStyle, type WearableStyle, wardrobeDefaults, type WardrobeCoins, type Wearable } from "./wardrobe";
import { REWARDS_DEFAULTS, sanitiseRewards, type RewardsRule } from "./rewards";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { CoinLedger, type BuyRefusal } from "./coinLedger";
import { SyncEngine } from "./sync";
import { ApiError, request } from "./sync/api";
import { applyDoc, revisionOf } from "./sync/apply";
import { SessionAPI, withFreshToken } from "./sync/session";
import { CoinsAPI } from "./coins";
import { saveDeploymentRule } from "./deploymentRules";
import { setFreezeBank, streakOn } from "./streak";

export type ShopKind = "companion" | "freeze" | "frame" | "furniture" | "house" | "ride" | Wearable;

type WearSlot = Exclude<ShopKind, "freeze" | "furniture" | "house">;

export interface KindRule {
  /** Owned for good (worn from My things) rather than used up. */
  keep: boolean;
  /** The slot a kept item is worn in; one item per slot. */
  slot?: WearSlot;
}

export const KINDS: Record<ShopKind, KindRule> = {
  companion: { keep: true, slot: "companion" },
  pet: { keep: true, slot: "pet" },
  hat: { keep: true, slot: "hat" },
  hair: { keep: true, slot: "hair" },
  glasses: { keep: true, slot: "glasses" },
  bag: { keep: true, slot: "bag" },
  top: { keep: true, slot: "top" },
  pants: { keep: true, slot: "pants" },
  shoes: { keep: true, slot: "shoes" },
  /* Ridden in Koda City; the chosen one is the one Koda takes. */
  ride: { keep: true, slot: "ride" },
  freeze: { keep: false },
  frame: { keep: true, slot: "frame" },
  /* Kept and placed in the child's room (the toy box first), not worn. */
  furniture: { keep: true },
  /* A room of the child's house: built, not worn, and sold only at the house (never on a shop shelf). */
  house: { keep: true },
};

/**
 * Room furniture: one item per styled piece, its value the piece id
 * (`shape:style`, see `world/home/homeStyles.ts`), priced by size against a
 * daily cap of about 120 coins: a few days of learning for a bed. The same
 * list as the server's `FURNITURE_ITEMS`.
 */
const FURNITURE_PRICE: Record<string, number> = { bed: 400, wardrobe: 300, desk: 300, mirror: 200, shelf: 200, plant: 150, chest: 150 };
export const FURNITURE_ITEMS: ShopItem[] = ["khmer", "space"].flatMap((style) =>
  Object.entries(FURNITURE_PRICE).map(([shape, price]) => ({ id: `room-${shape}-${style}`, kind: "furniture" as const, price, value: `${shape}:${style}` })),
);

/** Ring colours a frame may be. No yellow (hard to read); the coin's gold is the coin's alone. */
export const FRAME_COLOURS = ["violet", "sky", "rose", "emerald", "indigo", "rainbow"] as const;
export type FrameColour = (typeof FRAME_COLOURS)[number];

export interface ShopItem {
  access?: "free" | "paid";
  archived?: boolean;
  wardrobeCollection?: string;
  style?: WearableStyle;
  id: string;
  kind: ShopKind;
  /** Coins. A freeze takes its price from the coin rule instead (Admin → Scoring → Streak). */
  price: number;
  /**
   * What it shows: a colour (frame, clothes, ride), a character id (companion),
   * a room piece `shape:style` (furniture). Unused for a freeze.
   */
  value: string;
  /** Owner's own names; a shipped item is named by the app's translations. */
  names?: { en?: string; km?: string };
  /** Ages it is offered to, inclusive. Missing: every age. */
  ages?: [number, number];
  /** Not for sale now. A child who owns it keeps it and keeps wearing it. */
  hidden?: boolean;
  /** Added by the owner (can be deleted); shipped items can only be hidden. */
  custom?: boolean;
}

export type WardrobeCollection = { id: string; names: { en: string; km: string }; hidden?: boolean };
export const ROOM_THEMES = ["cozy", "forest"] as const;
export type RoomTheme = typeof ROOM_THEMES[number];
export const dressDefaults = { enabled: true, purchases: true, characters: true, testOnly: false, maintenance: false, testers: [] as string[] };
export type DressControls = typeof dressDefaults;

export async function testerKey(learner: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(learner));
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
}

export function useDressAccess(learner: string) {
  const flags = useShop().dressUp ?? dressDefaults;
  const [tester, setTester] = useState<{ learner: string; key: string }>();
  useEffect(() => {
    if (!flags.testOnly || !learner) return;
    let active = true;
    testerKey(learner).then(key => { if (active) setTester({ learner, key }); }).catch(() => {});
    return () => { active = false; };
  }, [learner, flags.testOnly]);
  return flags.enabled && !flags.maintenance &&
    (!flags.testOnly || (tester?.learner === learner && flags.testers.includes(tester.key)));
}

export interface ShopConfig {
  dressUp?: DressControls;
  roomTheme?: RoomTheme;
  /** How the 3D shop is set out (Shop Studio → 3D shop). */
  store?: StoreDesign;
  wardrobeCollections?: WardrobeCollection[];
  starter?: { version: number; slots: Record<"companion" | "top" | "pants" | "shoes", string> & Partial<Record<"hat" | "hair" | "glasses" | "bag" | "pet", string>> };
  wardrobeCoins: WardrobeCoins;
  /** The shop at all. Off: no Shop button, nothing to buy; owned things stay worn. */
  enabled: boolean;
  items: ShopItem[];
  /** Parent rewards: Koda's list, on for Free and/or paid plans. */
  rewards: RewardsRule;
}

/** Sold in the 3D shop under the dress-up rules: clothes, characters and rides. */
export const onAStand = (kind: string): kind is Wearable | "companion" | "ride" => isWearable(kind) || kind === "companion" || kind === "ride";

/** Wardrobe manages wearables, and the Room Studio furniture, separately from the Single Items list. */
export const isSingleItem = (item: ShopItem) => !isWearable(item.kind) && item.kind !== "furniture" && item.kind !== "house" && item.kind !== "companion";

export const CUTE_ITEMS = cuteGoods as ShopItem[];

export const SHOP_DEFAULTS: ShopConfig = {
  wardrobeCoins: wardrobeDefaults(),
  enabled: true,
  rewards: REWARDS_DEFAULTS,
  items: [
    { id: "streak-freeze", kind: "freeze", price: 50, value: "" },
    { id: "frame-violet", kind: "frame", price: 250, value: "violet" },
    { id: "frame-sky", kind: "frame", price: 250, value: "sky" },
    { id: "frame-rose", kind: "frame", price: 250, value: "rose" },
    { id: "frame-emerald", kind: "frame", price: 250, value: "emerald" },
    { id: "frame-rainbow", kind: "frame", price: 400, value: "rainbow" },
    { id: "cozy-hat", kind: "hat", value: "#2575cf", style: "cap", price: 150, names: { en: "Sky cap", km: "មួកពណ៌ផ្ទៃមេឃ" } },
    ...FURNITURE_ITEMS,
    ...HOUSE_ITEMS,
    ...WEAR_ITEMS,
    ...RIDE_ITEMS,
    ...CUTE_ITEMS,
  ],
};

const STORAGE_KEY = "koda_shop_v1";
const ID = /^[a-z0-9][a-z0-9-]{1,39}$/;
export const MAX_ITEMS = 2000;

const text = (v: unknown, max = 40): string | undefined => {
  if (typeof v !== "string") return undefined;
  const s = v.trim().slice(0, max);
  return s || undefined;
};

/** One item, or null when it cannot be sold or drawn. */
export const sanitiseItem = (raw: unknown): ShopItem | null => {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Partial<ShopItem>;
  if (typeof r.id !== "string" || !ID.test(r.id)) return null;
  if (!r.kind || !(r.kind in KINDS)) return null;
  const price = Math.round(Number(r.price));
  const dress = onAStand(r.kind);
  if (r.access !== undefined && (!dress || !["paid", "free"].includes(r.access))) return null;
  if (r.access === "free" ? r.price !== 0 : !Number.isFinite(price) || price < 1 || price > 5000) return null;
  if (r.kind === "companion" && !KODA_AVATAR_IDS.includes(r.value as KodaAvatarId)) return null;
  const value = typeof r.value === "string" ? r.value.trim().slice(0, 80) : "";
  if ((isWearable(r.kind) || r.kind === "ride") && !/^#[0-9a-f]{6}$/i.test(value)) return null;
  if (r.kind === "frame" && !(FRAME_COLOURS as readonly string[]).includes(value)) return null;
  if (r.kind === "house" && !HOUSE_ITEMS.some((it) => it.id === r.id && it.value === value)) return null;
  if (r.kind === "furniture" && !/^[a-z]+(:[a-z]+)?$/.test(value)) return null;
  const style = wearableStyle(r.kind, r.style);
  const names = { en: text(r.names?.en), km: text(r.names?.km) };
  const lo = Math.round(Number(r.ages?.[0]));
  const hi = Math.round(Number(r.ages?.[1]));
  const ages: [number, number] | undefined =
    Array.isArray(r.ages) && Number.isFinite(lo) && Number.isFinite(hi) && lo >= 3 && hi <= 99 && lo <= hi ? [lo, hi] : undefined;
  return {
    id: r.id,
    kind: r.kind,
    ...(r.access ? { access: r.access } : {}),
    ...(dress && r.archived ? { archived: true } : {}),
    ...(dress && text(r.wardrobeCollection) ? { wardrobeCollection: text(r.wardrobeCollection) } : {}),
    ...(style ? { style } : {}),
    price,
    value,
    ...(names.en || names.km ? { names: { ...(names.en ? { en: names.en } : {}), ...(names.km ? { km: names.km } : {}) } } : {}),
    ...(ages ? { ages } : {}),
    ...(r.hidden ? { hidden: true } : {}),
    ...(r.custom ? { custom: true } : {}),
  };
};

export const builtin: ShopItem[] = [
  { id: "starter-companion", kind: "companion", value: "bear", price: 0, access: "free", names: { en: "Koda Bear", km: "ខ្លាឃ្មុំ" } },
  { id: "starter-top", kind: "top", value: "#8d55d4", price: 0, access: "free", names: { en: "Classic shirt", km: "អាវ" } },
  { id: "starter-pants", kind: "pants", value: "#433389", price: 0, access: "free", names: { en: "Classic pants", km: "ខោ" } },
  { id: "starter-shoes", kind: "shoes", value: "#6836a7", price: 0, access: "free", names: { en: "Classic shoes", km: "ស្បែកជើង" } },
];

export function listed(item: ShopItem, groups: WardrobeCollection[] = []) {
  return !item.hidden && !item.archived && (!item.wardrobeCollection ||
    groups.some(group => group.id === item.wardrobeCollection && !group.hidden));
}

/** Keeps a hand-edited or half-pulled catalogue from showing anything broken. */
export const sanitiseShop = (raw: Partial<ShopConfig> | null | undefined): ShopConfig => {
  const seen = new Set<string>();
  const items: ShopItem[] = [];
  for (const it of Array.isArray(raw?.items) ? raw.items : SHOP_DEFAULTS.items) {
    const item = sanitiseItem(it);
    if (!item || seen.has(item.id)) continue;
    seen.add(item.id);
    items.push(item);
    if (items.length >= MAX_ITEMS) break;
  }
  /* Furniture and looks came after many owners saved their shop: a shipped piece missing from the saved list is still for sale. */
  for (const it of [...FURNITURE_ITEMS, ...HOUSE_ITEMS, ...WEAR_ITEMS, ...RIDE_ITEMS, ...CUTE_ITEMS]) {
    if (seen.has(it.id) || items.length >= MAX_ITEMS) continue;
    seen.add(it.id);
    items.push(it);
  }
  const wardrobeCollections = Array.isArray(raw?.wardrobeCollections)
    ? raw.wardrobeCollections.filter(c => c && typeof c.id === "string" && typeof c.names?.en === "string" && typeof c.names?.km === "string")
    : [];
  const roomTheme = ROOM_THEMES.find(theme => theme === raw?.roomTheme) ?? "cozy";
  const starter = raw?.starter;
  const slots = starter?.slots;
  const valid = starter && Number.isSafeInteger(starter.version) && starter.version > 0 && slots &&
    slots.companion && slots.top && slots.pants && slots.shoes &&
    Object.entries(slots).every(([kind, id]) => [...builtin, ...items].some(it =>
      it.id === id && it.kind === kind && it.access === "free" && listed(it, wardrobeCollections) && !it.ages));
  return { ...(raw?.dressUp ? { dressUp: { ...dressDefaults, ...raw.dressUp } } : {}), wardrobeCollections, roomTheme, ...(raw?.store ? { store: sanitiseStore(raw.store) } : {}), ...(valid ? { starter } : {}), wardrobeCoins: wardrobeDefaults(raw?.wardrobeCoins), enabled: raw?.enabled !== false, items, rewards: sanitiseRewards(raw?.rewards) };
};

const listeners = new Set<() => void>();
let version = 0;

const load = (): ShopConfig => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? sanitiseShop(JSON.parse(raw) as Partial<ShopConfig>) : sanitiseShop(SHOP_DEFAULTS);
  } catch {
    return sanitiseShop(SHOP_DEFAULTS);
  }
};

let config: ShopConfig = load();

const persist = (push = true) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    if (push) void saveDeploymentRule("shop", config);
  } catch {
    /* a blocked store costs this device the saved catalogue only */
  }
  version += 1;
  for (const cb of listeners) cb();
};

export const ShopAPI = {
  version: () => version,
  subscribe(cb: () => void): () => void {
    listeners.add(cb);
    return () => listeners.delete(cb);
  },
  current(): ShopConfig {
    return config;
  },
  update(next: Partial<ShopConfig>): void {
    config = sanitiseShop({ ...config, ...next });
    persist();
  },
  /** Only report a wardrobe release after the deployment accepted the catalogue. */
  async saveWardrobe(items: ShopItem[], wardrobeCoins = config.wardrobeCoins,
    settings: Partial<Pick<ShopConfig, "starter" | "roomTheme" | "wardrobeCollections" | "dressUp" | "store">> = {}): Promise<void> {
    const before = config;
    const next = sanitiseShop({ ...before, ...settings, items, wardrobeCoins });
    if (next.items.length !== items.length) throw new Error("Invalid wardrobe");
    if ((settings.starter || before.starter) && !next.starter) throw new Error("Replace the starter before retiring this item");
    const saved = await withFreshToken(token =>
      request<{ value: ShopConfig }>("/defaults/shop", { method: "PUT", token, body: { value: next } }));
    if (config !== before) throw new Error("Catalogue changed during save");
    config = saved?.value ? sanitiseShop(saved.value) : next;
    persist(false);
  },
  /** Change one item (by id), keeping its place. */
  updateItem(id: string, patch: Partial<ShopItem>): void {
    this.update({ items: config.items.map((it) => (it.id === id ? { ...it, ...patch, id, kind: it.kind } : it)) });
  },
  /** Add an owner's item at the end. False when the id is taken or the item is not valid. */
  addItem(item: ShopItem): boolean {
    const clean = sanitiseItem({ ...item, custom: true });
    if (!clean || config.items.length >= MAX_ITEMS || config.items.some((it) => it.id === clean.id)) return false;
    this.update({ items: [...config.items, clean] });
    return true;
  },
  /** Only an owner's own item; a shipped one is hidden instead. */
  removeItem(id: string): void {
    this.update({ items: config.items.filter((it) => it.id !== id || !it.custom) });
  },
  move(id: string, by: -1 | 1): void {
    const items = [...config.items];
    const i = items.findIndex((it) => it.id === id);
    if (i < 0 || !isSingleItem(items[i])) return;
    // Swap adjacent single items without moving any intervening wardrobe pieces.
    let j = i + by;
    while (items[j] && !isSingleItem(items[j])) j += by;
    if (!items[j]) return;
    [items[i], items[j]] = [items[j], items[i]];
    this.update({ items });
  },
  isEdited(): boolean {
    return JSON.stringify(config) !== JSON.stringify(sanitiseShop(SHOP_DEFAULTS));
  },
  reset(): void {
    config = sanitiseShop(SHOP_DEFAULTS);
    persist();
  },
  /** Any item in the catalogue by id. */
  item(id: string): ShopItem | undefined {
    return config.items.find((it) => it.id === id);
  },
};

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE_KEY) return;
    config = load();
    version += 1;
    for (const cb of listeners) cb();
  });
}

/** The catalogue, live. */
export function useShop(): ShopConfig {
  useSyncExternalStore(ShopAPI.subscribe, ShopAPI.version);
  return ShopAPI.current();
}

/** Everything the Shop sells or has sold, live. House rooms are built at the house, not here. */
export function useShopItems(): ShopItem[] {
  const { items } = useShop();
  return useMemo(() => items.filter((it) => it.kind !== "house"), [items]);
}

/* ------------------------------------------------------------------ *
 * A child and the shop.
 * ------------------------------------------------------------------ */

/** The room pieces (`shape:style`) a child owns, bought or given, on any device. */
export function ownedFurniture(learner: string): string[] {
  const owned = CoinLedger.ownedIds(learner);
  return ShopAPI.current().items.filter((it) => it.kind === "furniture" && owned.has(it.id)).map((it) => it.value);
}

/** What an item costs now: a freeze follows the coin rule's freeze price. */
export const priceOf = (item: ShopItem): number => (item.kind === "freeze" ? CoinsAPI.current().freezePrice : item.price);

/** For sale to a child of this age (unknown age: everything not age-limited, and the rest too). */
function dressSale(item: ShopItem, access?: boolean) {
  if (!onAStand(item.kind)) return true;
  const flags = config.dressUp ?? dressDefaults;
  return flags.enabled && !flags.maintenance && (!flags.testOnly || access === true) &&
    (item.access === "free" || (flags.purchases && (item.kind !== "companion" || flags.characters)));
}

export const offeredTo = (item: ShopItem, age?: number, access?: boolean): boolean =>
  dressSale(item, access) &&
  listed(item, config.wardrobeCollections) &&
  // A streak freeze only means something while streaks are counted.
  (item.kind !== "freeze" || streakOn()) && (!item.ages || age === undefined || (age >= item.ages[0] && age <= item.ages[1]));

/** Streak freezes held now: every freeze bought, less every one used up. */
export const freezesHeld = (learner: string, items: readonly ShopItem[] = ShopAPI.current().items): number => {
  const bought = items.filter((it) => it.kind === "freeze").reduce((s, it) => s + CoinLedger.bought(learner, it.id), 0);
  return Math.max(0, bought - CoinLedger.usedKeys(learner, "freeze:").length);
};

/** What every child's Koda begins with, before anyone has signed in. */
export function startingItems(shop: ShopConfig = config): readonly ShopItem[] {
  if (!shop.starter) return builtin;
  const catalogue = [...builtin, ...shop.items];
  return Object.entries(shop.starter.slots).flatMap(([kind, id]) => {
    const item = catalogue.find(it => it.id === id && it.kind === kind);
    return item ? [item] : [];
  });
}

export function starterItems(learner: string): ShopItem[] {
  const grant = CoinLedger.starter(learner);
  if (grant) return grant.items;
  if (!learner || SessionAPI.current()?.learnerId !== learner) return [];
  return builtin;
}

export function withStarter(learner: string, items: ShopItem[]): ShopItem[] {
  const starter = starterItems(learner);
  return [...items.filter(it => !starter.some(piece => piece.id === it.id)), ...starter];
}

export function availableCharacters(learner: string) {
  if (!config.items.some(it => it.kind === "companion") || CoinLedger.starter(learner)?.legacy)
    return KODA_AVATAR_IDS;
  const starter = starterItems(learner);
  const owned = CoinLedger.ownedIds(learner);
  return KODA_AVATAR_IDS.filter(model => {
    const listing = config.items.find(it => it.kind === "companion" && it.value === model);
    return !listing || owned.has(listing.id) || starter.some(it => it.kind === "companion" && it.value === model);
  });
}

/** Keep preview defaults out of the ledger. The server snapshot wins on reconnect. */
export function installStarter(learner: string) {
  let stopped = false;
  const sync = async () => {
    if (CoinLedger.starter(learner)) return;
    try {
      const result = await withFreshToken(token => request<{ key: string; rev: number; body: Record<string, unknown> }>(
        "/shop/starter", { method: "POST", token, body: { learnerId: learner } }));
      if (!stopped && result.key === learner + ":shop" && result.rev >= revisionOf("coinDevice", result.key))
        applyDoc({ kind: "coinDevice", serverSeq: 0, ...result });
    } catch { /* The next connection or sign-in retries without spending. */ }
  };
  void sync();
  window.addEventListener("online", sync);
  return () => { stopped = true; window.removeEventListener("online", sync); };
}

export function resetStarterClothes(learner: string) {
  const starter = starterItems(learner);
  if (!starter.length) return;
  for (const slot of WEARABLES) wearItem(learner, slot, starter.find(it => it.kind === slot) ?? null);
}

export function inventory(learner: string) {
  const owned = CoinLedger.ownedIds(learner);
  const starter = starterItems(learner);
  const legacy = CoinLedger.starter(learner)?.legacy;
  return (item: ShopItem) => owned.has(item.id) ||
    (item.kind === "companion" && (!!legacy || starter.some(it => it.kind === "companion" && it.value === item.value))) ||
    starter.some(it => it.id === item.id && it.kind === item.kind);
}

export const ownsItem = (learner: string, item: ShopItem): boolean =>
  KINDS[item.kind].keep ? inventory(learner)(item) : freezesHeld(learner) > 0;

/** Why a buy would be refused on what this device knows, before asking the server. */
export function buyRefusal(learner: string, item: ShopItem): BuyRefusal | null {
  if (!ShopAPI.current().enabled || item.hidden) return "free";
  if (KINDS[item.kind].keep && ownsItem(learner, item)) return "owned";
  if (item.kind === "freeze" && freezesHeld(learner) >= CoinsAPI.current().freezeHold) return "full";
  if (CoinLedger.balance(learner) < priceOf(item)) return "short";
  return null;
}

const SERVER_REFUSALS: Record<string, BuyRefusal> = {
  price_changed: "price_changed",
  short: "short",
  owned: "owned",
  full: "full",
  free: "free",
  not_for_sale: "free",
  shop_closed: "free",
  room_first: "room_first",
};

/**
 * Buy one, online only: coins are managed by the server, so it decides (it
 * adds up every device's coins and records the spend). Unsent coins go up
 * first so they count; "short" here is only this phone's view, so the server
 * is still asked. `null` when bought; otherwise why not.
 */
export async function buyItem(learner: string, item: ShopItem): Promise<BuyRefusal | null> {
  const local = buyRefusal(learner, item);
  if (local && local !== "short") return local;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return "offline";
  try {
    await SyncEngine.flush();
    const done = await withFreshToken((token) =>
      request<{ key: string; rev: number; body: Record<string, unknown> }>("/shop/buy", {
        method: "POST",
        token,
        body: {
          learnerId: learner, itemId: item.id,
          ...(onAStand(item.kind) || item.kind === "house" ? { expectedPrice: item.price } : {}),
        },
        timeoutMs: 12_000,
      }),
    );
    // Kept at once, as a pull would: merged, its revision remembered, listeners told.
    applyDoc({ kind: "coinDevice", key: done.key, rev: done.rev, serverSeq: 0, body: done.body });
    return null;
  } catch (e) {
    if (e instanceof ApiError) return e.isOffline ? "offline" : (SERVER_REFUSALS[e.code] ?? "failed");
    return "offline";
  }
}

/** Wear a kept item the child owns (or `null` to take that slot off). False when not theirs. */
export function wearItem(learner: string, slot: WearSlot, item: ShopItem | null): boolean {
  if (slot === "companion") return false; // Companions are saved in the learner profile.
  if (item && (KINDS[item.kind].slot !== slot || !ownsItem(learner, item))) return false;
  CoinLedger.equip(learner, slot, item?.id ?? "");
  return true;
}

/** The item worn in a slot, if the child still owns it and it still exists. */
export function wornItem(learner: string, slot: WearSlot): ShopItem | undefined {
  const id = CoinLedger.equipped(learner)[slot]?.id;
  const starter = starterItems(learner).find(it => it.kind === slot);
  if (id === undefined || id === starter?.id) return starter;
  if (!id) return undefined;
  const item = ShopAPI.item(id);
  return item && KINDS[item.kind].slot === slot && ownsItem(learner, item) ? item : starter;
}

/**
 * Give the streak this child's freezes: held ones keep the flame alive across
 * a gap, and a practice that crosses one uses them up. Returns the undo.
 */
export function installFreezeBank(learner: string): () => void {
  const bank = {
    held: () => (ShopAPI.current().enabled ? freezesHeld(learner) : 0),
    use: (keys: readonly string[]) => CoinLedger.use(learner, keys),
  };
  setFreezeBank(bank);
  // Bought or used on any device: the flame is asked again.
  const off = CoinLedger.subscribe(() => setFreezeBank(bank));
  return () => {
    off();
    setFreezeBank(null);
  };
}

/** Told when the shop's catalogue or any coin record changes. */
export const subscribeShopAndCoins = (fn: () => void): (() => void) => {
  const a = ShopAPI.subscribe(fn);
  const b = CoinLedger.subscribe(fn);
  return () => {
    a();
    b();
  };
};

/** The item a child wears in a slot, live across devices and catalogue edits. */
export function useWornItem(learner: string | null | undefined, slot: WearSlot): ShopItem | undefined {
  useShopTick();
  return learner ? wornItem(learner, slot) : undefined;
}

/** A number that changes whenever the shop or this device's coin records do: repaint on it. */
export function useShopTick(): number {
  return useSyncExternalStore(subscribeShopAndCoins, () => ShopAPI.version() * 1_000_003 + coinTick, () => 0);
}
let coinTick = 0;
if (typeof window !== "undefined") CoinLedger.subscribe(() => (coinTick += 1));
