/**
 * The coin shop: what a child can spend coins on.
 *
 * Two halves, like the coin rule:
 *
 *   - **Kinds** (here, in code): what an item *does*. A streak freeze is used
 *     up; a banner, a frame or an avatar is kept and worn. Adding a kind later
 *     (album cards) is one entry in `KINDS` and one way to draw it.
 *   - **The catalogue** (`ShopAPI`, a deployment rule): which items are for
 *     sale, at what price, under what name, for which ages. The owner edits it
 *     in Admin → Shop; these defaults ship with the app and work offline.
 *
 * What a child owns lives in their coin record (`coinLedger.ts`), so buying
 * works offline and every device agrees. Design: docs/superpowers/plans/
 * 2026-12-08-coin-shop.md.
 */

import { isWearable, wearableStyle, type WearableStyle, wardrobeDefaults, type WardrobeCoins, type Wearable } from "./wardrobe";
import { REWARDS_DEFAULTS, sanitiseRewards, type RewardsRule } from "./rewards";
import { useSyncExternalStore } from "react";
import { CoinLedger, type BuyRefusal } from "./coinLedger";
import { SyncEngine } from "./sync";
import { ApiError, request } from "./sync/api";
import { applyDoc } from "./sync/apply";
import { withFreshToken } from "./sync/session";
import { CoinsAPI } from "./coins";
import { saveDeploymentRule } from "./deploymentRules";
import { setFreezeBank, streakOn } from "./streak";
import { artLibrarySnapshot, useArtLibrary } from "../assets/svg/useArt";

export type ShopKind = "freeze" | "banner" | "frame" | "avatar" | "furniture" | Wearable;

type WearSlot = Exclude<ShopKind, "freeze" | "furniture">;

export interface KindRule {
  /** Owned for good (worn from My things) rather than used up. */
  keep: boolean;
  /** The slot a kept item is worn in; one item per slot. */
  slot?: WearSlot;
}

export const KINDS: Record<ShopKind, KindRule> = {
  hat: { keep: true, slot: "hat" },
  glasses: { keep: true, slot: "glasses" },
  top: { keep: true, slot: "top" },
  pants: { keep: true, slot: "pants" },
  shoes: { keep: true, slot: "shoes" },
  freeze: { keep: false },
  banner: { keep: true, slot: "banner" },
  frame: { keep: true, slot: "frame" },
  avatar: { keep: true, slot: "avatar" },
  /* Kept and placed in the child's room (the toy box first), not worn. */
  furniture: { keep: true },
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

/** The Home banner pictures that ship with the app (see `ChildHomeHero`). */
export const BANNER_THEMES = ["storybook", "fishing", "exploring", "stargazing"] as const;

export interface ShopItem {
  style?: WearableStyle;
  id: string;
  kind: ShopKind;
  /** Coins. A freeze takes its price from the coin rule instead (Admin → Scoring → Streak). */
  price: number;
  /**
   * What it shows: a banner theme id or an art asset id (banner), a frame
   * colour (frame), an art asset id (avatar). Unused for a freeze.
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
  /** The Art collection this picture is sold from (`ShopCollection.id`). */
  collection?: string;
}

/** One picture's own settings inside a collection. */
export interface PictureSettings {
  price?: number;
  hidden?: boolean;
  names?: { en?: string; km?: string };
}

/**
 * An Art category sold as a set: every picture filed under `category` on the
 * Art page is for sale, as an avatar or a Home banner, at `price` each. A
 * picture added to that category later is in the shop at once.
 */
export interface ShopCollection {
  id: string;
  category: string;
  kind: "avatar" | "banner";
  price: number;
  names?: { en?: string; km?: string };
  ages?: [number, number];
  hidden?: boolean;
  /** Art id → that picture's own price, names, or hidden. */
  pictures?: Record<string, PictureSettings>;
  /** Coins the owner gives once for buying every picture in the set (1–1000). */
  /** Coins paid once when a child owns `percent` of the set (50–100; unset = all of it). */
  gift?: { coins: number; percent?: number };
}

export interface ShopConfig {
  wardrobeCoins: WardrobeCoins;
  /** The shop at all. Off: no Shop button, nothing to buy; owned things stay worn. */
  enabled: boolean;
  items: ShopItem[];
  collections: ShopCollection[];
  /** Children may share pictures they bought with buddies at a discount. */
  share: { enabled: boolean };
  /** Parent rewards: Koda's list, on for Free and/or paid plans. */
  rewards: RewardsRule;
}

/** Wardrobe manages wearables, and the Room Studio furniture, separately from the Single Items list. */
export const isSingleItem = (item: ShopItem) => !isWearable(item.kind) && item.kind !== "furniture";

export const SHOP_DEFAULTS: ShopConfig = {
  wardrobeCoins: wardrobeDefaults(),
  enabled: true,
  share: { enabled: true },
  rewards: REWARDS_DEFAULTS,
  collections: [],
  items: [
    { id: "streak-freeze", kind: "freeze", price: 50, value: "" },
    { id: "frame-violet", kind: "frame", price: 250, value: "violet" },
    { id: "frame-sky", kind: "frame", price: 250, value: "sky" },
    { id: "frame-rose", kind: "frame", price: 250, value: "rose" },
    { id: "frame-emerald", kind: "frame", price: 250, value: "emerald" },
    { id: "frame-rainbow", kind: "frame", price: 400, value: "rainbow" },
    { id: "banner-fishing", kind: "banner", price: 300, value: "fishing" },
    { id: "banner-exploring", kind: "banner", price: 300, value: "exploring" },
    { id: "banner-stargazing", kind: "banner", price: 300, value: "stargazing" },
    ...FURNITURE_ITEMS,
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
  if (!Number.isFinite(price) || price < 1 || price > 5000) return null;
  const value = typeof r.value === "string" ? r.value.trim().slice(0, 80) : "";
  if (isWearable(r.kind) && !/^#[0-9a-f]{6}$/i.test(value)) return null;
  if (r.kind === "frame" && !(FRAME_COLOURS as readonly string[]).includes(value)) return null;
  if ((r.kind === "banner" || r.kind === "avatar") && !value) return null;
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
    ...(style ? { style } : {}),
    price,
    value,
    ...(names.en || names.km ? { names: { ...(names.en ? { en: names.en } : {}), ...(names.km ? { km: names.km } : {}) } } : {}),
    ...(ages ? { ages } : {}),
    ...(r.hidden ? { hidden: true } : {}),
    ...(r.custom ? { custom: true } : {}),
  };
};

const names = (raw: unknown): { en?: string; km?: string } | undefined => {
  const r = (raw ?? {}) as { en?: unknown; km?: unknown };
  const en = text(r.en);
  const km = text(r.km);
  return en || km ? { ...(en ? { en } : {}), ...(km ? { km } : {}) } : undefined;
};

const agesOf = (raw: unknown): [number, number] | undefined => {
  if (!Array.isArray(raw)) return undefined;
  const lo = Math.round(Number(raw[0]));
  const hi = Math.round(Number(raw[1]));
  return Number.isFinite(lo) && Number.isFinite(hi) && lo >= 3 && hi <= 99 && lo <= hi ? [lo, hi] : undefined;
};

const priceOk = (v: unknown): number | undefined => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 1 && n <= 5000 ? n : undefined;
};

/** One collection, or null when it cannot be sold. */
export const sanitiseCollection = (raw: unknown): ShopCollection | null => {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Partial<ShopCollection>;
  if (typeof r.id !== "string" || !ID.test(r.id)) return null;
  const category = typeof r.category === "string" ? r.category.trim().toLowerCase().slice(0, 60) : "";
  if (!category || category === "avatars") return null;
  if (r.kind !== "avatar" && r.kind !== "banner") return null;
  const price = priceOk(r.price);
  if (!price) return null;
  const pictures: Record<string, PictureSettings> = {};
  for (const [art, p] of Object.entries(r.pictures ?? {}).slice(0, 500)) {
    if (!p || typeof p !== "object") continue;
    const own: PictureSettings = {};
    const pp = priceOk(p.price);
    if (pp) own.price = pp;
    if (p.hidden) own.hidden = true;
    const n = names(p.names);
    if (n) own.names = n;
    if (Object.keys(own).length) pictures[art.slice(0, 80)] = own;
  }
  const n = names(r.names);
  const ages = agesOf(r.ages);
  const giftCoins = Math.min(1000, Math.round(Number(r.gift?.coins) || 0));
  const giftPercent = Math.round(Number(r.gift?.percent) || 0);
  return {
    id: r.id,
    category,
    kind: r.kind,
    price,
    ...(n ? { names: n } : {}),
    ...(ages ? { ages } : {}),
    ...(r.hidden ? { hidden: true } : {}),
    ...(Object.keys(pictures).length ? { pictures } : {}),
    ...(giftCoins > 0
      ? { gift: { coins: giftCoins, ...(giftPercent > 0 && giftPercent < 100 ? { percent: Math.max(50, giftPercent) } : {}) } }
      : {}),
  };
};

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
  /* Furniture came after many owners saved their shop: a shipped piece missing from the saved list is still for sale. */
  for (const it of FURNITURE_ITEMS) {
    if (seen.has(it.id) || items.length >= MAX_ITEMS) continue;
    seen.add(it.id);
    items.push(it);
  }
  const collections: ShopCollection[] = [];
  const ids = new Set<string>();
  const categories = new Set<string>();
  for (const c of Array.isArray(raw?.collections) ? raw.collections : []) {
    const col = sanitiseCollection(c);
    if (!col || ids.has(col.id) || categories.has(col.category)) continue;
    ids.add(col.id);
    categories.add(col.category);
    collections.push(col);
    if (collections.length >= 50) break;
  }
  return { wardrobeCoins: wardrobeDefaults(raw?.wardrobeCoins), enabled: raw?.enabled !== false, items, collections, share: { enabled: raw?.share?.enabled !== false }, rewards: sanitiseRewards(raw?.rewards) };
};

/** The shop's id for a picture from an Art collection: by picture, so moving it keeps it bought. */
export const pictureItemId = (artId: string): string => `art:${artId}`;

/** A readable name from an art id when the owner gave none: "avatar-river-dolphin" → "River Dolphin". */
export const artName = (artId: string, category = ""): string =>
  artId
    .replace(new RegExp(`^${category.replace(/[^a-z0-9-]/g, "")}-`), "")
    .replace(/^(avatar|banner)-/, "")
    .split("-")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ") || artId;

/** Every picture in a collection as a shop item, in the Art library's order. */
export const collectionItems = (col: ShopCollection, library: readonly { id: string; category: string }[]): ShopItem[] =>
  library
    .filter((a) => a.category === col.category)
    .map((a) => {
      const own = col.pictures?.[a.id] ?? {};
      return {
        id: pictureItemId(a.id),
        kind: col.kind,
        price: own.price ?? col.price,
        value: a.id,
        ...(own.names ? { names: own.names } : {}),
        ...(col.ages ? { ages: col.ages } : {}),
        ...(col.hidden || own.hidden ? { hidden: true } : {}),
        collection: col.id,
      };
    });

/** Everything the shop sells or has sold: its own items, then every collection's pictures. */
export const allItems = (config: ShopConfig, library: readonly { id: string; category: string }[]): ShopItem[] => [
  ...config.items,
  ...config.collections.flatMap((c) => collectionItems(c, library)),
];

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
  async saveWardrobe(items: ShopItem[], wardrobeCoins = config.wardrobeCoins): Promise<void> {
    const before = config;
    const next = sanitiseShop({ ...before, items, wardrobeCoins });
    if (next.items.length !== items.length) throw new Error("Invalid wardrobe");
    await withFreshToken(async (token) => {
      await request("/defaults/shop", { method: "PUT", token, body: { value: next } });
    });
    if (config !== before) throw new Error("Catalogue changed during save");
    config = next;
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
  /** Any item in the catalogue by id, a collection's pictures included. */
  item(id: string): ShopItem | undefined {
    if (!id.startsWith("art:")) return config.items.find((it) => it.id === id);
    const artId = id.slice(4);
    const art = artLibrarySnapshot().find((a) => a.id === artId);
    const col = art && config.collections.find((c) => c.category === art.category);
    return col ? collectionItems(col, [art]).at(0) : undefined;
  },
  /** Sell an Art category as a collection. False when that category is sold already or not valid. */
  addCollection(col: Omit<ShopCollection, "id"> & { id?: string }): boolean {
    const id = col.id ?? `col-${col.category}`.toLowerCase().replace(/[^a-z0-9-]+/g, "-").slice(0, 40);
    const clean = sanitiseCollection({ ...col, id });
    if (!clean || config.collections.some((c) => c.id === clean.id || c.category === clean.category)) return false;
    this.update({ collections: [...config.collections, clean] });
    return true;
  },
  updateCollection(id: string, patch: Partial<ShopCollection>): void {
    this.update({ collections: config.collections.map((c) => (c.id === id ? { ...c, ...patch, id, category: c.category } : c)) });
  },
  /** Moves a collection one place up or down: the order children see. */
  moveCollection(id: string, by: -1 | 1): void {
    const collections = [...config.collections];
    const i = collections.findIndex((c) => c.id === id);
    const j = i + by;
    if (i < 0 || j < 0 || j >= collections.length) return;
    [collections[i], collections[j]] = [collections[j], collections[i]];
    this.update({ collections });
  },
  removeCollection(id: string): void {
    this.update({ collections: config.collections.filter((c) => c.id !== id) });
  },
  /** Many pictures' own price or hidden in one save: for acting on a selection of hundreds. */
  setPictures(collection: string, artIds: readonly string[], patch: PictureSettings): void {
    const col = config.collections.find((c) => c.id === collection);
    if (!col || !artIds.length) return;
    const pictures = { ...(col.pictures ?? {}) };
    for (const id of artIds) pictures[id] = { ...(pictures[id] ?? {}), ...patch };
    this.updateCollection(collection, { pictures });
  },
  /** One picture's own price, names or hidden; `{}` clears them. */
  setPicture(collection: string, artId: string, patch: PictureSettings): void {
    const col = config.collections.find((c) => c.id === collection);
    if (!col) return;
    const current = col.pictures?.[artId] ?? {};
    const next = { ...current, ...patch };
    const pictures = { ...(col.pictures ?? {}), [artId]: next };
    this.updateCollection(collection, { pictures });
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

/** Every item, collections' pictures included, live as the catalogue or the Art library changes. */
export function useShopItems(): ShopItem[] {
  const config = useShop();
  return allItems(config, useArtLibrary());
}

/* ------------------------------------------------------------------ *
 * A child and the shop.
 * ------------------------------------------------------------------ */

/** Pictures a child must own for a set's gift: its percent of the set, rounded up (70 % of 8 is 6). Same rule as the server. */
export const giftNeeds = (col: ShopCollection, size: number): number => {
  const raw = col.gift?.percent ?? 100;
  const percent = raw > 0 ? Math.max(50, Math.min(100, Math.round(raw))) : 100;
  return Math.max(1, Math.ceil((size * percent) / 100));
};

/** What an item costs now: a freeze follows the coin rule's freeze price. */
/** The room pieces (`shape:style`) a child owns, bought or given, on any device. */
export function ownedFurniture(learner: string): string[] {
  const owned = CoinLedger.ownedIds(learner);
  return ShopAPI.current().items.filter((it) => it.kind === "furniture" && owned.has(it.id)).map((it) => it.value);
}

export const priceOf = (item: ShopItem): number => (item.kind === "freeze" ? CoinsAPI.current().freezePrice : item.price);

/** For sale to a child of this age (unknown age: everything not age-limited, and the rest too). */
export const offeredTo = (item: ShopItem, age?: number): boolean =>
  !item.hidden &&
  // A streak freeze only means something while streaks are counted.
  (item.kind !== "freeze" || streakOn()) && (!item.ages || age === undefined || (age >= item.ages[0] && age <= item.ages[1]));

/** Streak freezes held now: every freeze bought, less every one used up. */
export const freezesHeld = (learner: string, items: readonly ShopItem[] = ShopAPI.current().items): number => {
  const bought = items.filter((it) => it.kind === "freeze").reduce((s, it) => s + CoinLedger.bought(learner, it.id), 0);
  return Math.max(0, bought - CoinLedger.usedKeys(learner, "freeze:").length);
};

/** Whether the child paid coins for it: only those can be shared, and only those finish a set. */
export const paidFor = (learner: string, itemId: string): boolean => CoinLedger.paidFor(learner, itemId);

export const ownsItem = (learner: string, item: ShopItem): boolean =>
  KINDS[item.kind].keep ? CoinLedger.bought(learner, item.id) > 0 : freezesHeld(learner) > 0;

/** Why a buy would be refused on what this device knows, before asking the server. */
export function buyRefusal(learner: string, item: ShopItem, shareId?: string): BuyRefusal | null {
  if (!ShopAPI.current().enabled || item.hidden) return "free";
  if (KINDS[item.kind].keep && CoinLedger.bought(learner, item.id) > 0) return "owned";
  if (item.kind === "freeze" && freezesHeld(learner) >= CoinsAPI.current().freezeHold) return "full";
  // Through a share the server knows the discount; the price check is its.
  if (!shareId && CoinLedger.balance(learner) < priceOf(item)) return "short";
  return null;
}

const SERVER_REFUSALS: Record<string, BuyRefusal> = {
  short: "short",
  owned: "owned",
  full: "full",
  free: "free",
  not_for_sale: "free",
  shop_closed: "free",
  not_buddies: "not_buddies",
  offer_gone: "offer_gone",
};

/** Where a buy's finished-collection gifts go; set by `shopShares.ts` (kept apart to avoid an import cycle). */
let onGifts: (learner: string, gifts: readonly ShopGift[]) => void = () => {};
export const setGiftSink = (fn: typeof onGifts): void => {
  onGifts = fn;
};
export interface ShopGift {
  collection: string;
  coins: number;
}

/**
 * Buy one, online only: coins are managed by the server, so it decides (it
 * adds up every device's coins and records the spend). Unsent coins go up
 * first so they count; "short" here is only this phone's view, so the server
 * is still asked. `null` when bought; otherwise why not.
 */
export async function buyItem(learner: string, item: ShopItem, shareId?: string): Promise<BuyRefusal | null> {
  const local = buyRefusal(learner, item, shareId);
  if (local && local !== "short") return local;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return "offline";
  try {
    await SyncEngine.flush();
    const done = await withFreshToken((token) =>
      request<{ key: string; rev: number; body: Record<string, unknown>; gifts?: ShopGift[] }>("/shop/buy", {
        method: "POST",
        token,
        body: { learnerId: learner, itemId: item.id, ...(shareId ? { shareId } : {}) },
        timeoutMs: 12_000,
      }),
    );
    // Kept at once, as a pull would: merged, its revision remembered, listeners told.
    applyDoc({ kind: "coinDevice", key: done.key, rev: done.rev, serverSeq: 0, body: done.body });
    if (done.gifts?.length) onGifts(learner, done.gifts);
    return null;
  } catch (e) {
    if (e instanceof ApiError) return e.isOffline ? "offline" : (SERVER_REFUSALS[e.code] ?? "failed");
    return "offline";
  }
}

/** Wear a kept item the child owns (or `null` to take that slot off). False when not theirs. */
export function wearItem(learner: string, slot: WearSlot, item: ShopItem | null): boolean {
  if (item && (KINDS[item.kind].slot !== slot || CoinLedger.bought(learner, item.id) === 0)) return false;
  CoinLedger.equip(learner, slot, item?.id ?? "");
  return true;
}

/** The item worn in a slot, if the child still owns it and it still exists. */
export function wornItem(learner: string, slot: WearSlot): ShopItem | undefined {
  const id = CoinLedger.equipped(learner)[slot]?.id;
  if (!id) return undefined;
  const item = ShopAPI.item(id);
  return item && KINDS[item.kind].slot === slot && CoinLedger.bought(learner, id) > 0 ? item : undefined;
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
  const id = useSyncExternalStore(subscribeShopAndCoins, () => (learner ? (wornItem(learner, slot)?.id ?? "") : ""), () => "");
  return id ? ShopAPI.item(id) : undefined;
}

/** A number that changes whenever the shop or this device's coin records do: repaint on it. */
export function useShopTick(): number {
  return useSyncExternalStore(subscribeShopAndCoins, () => ShopAPI.version() * 1_000_003 + coinTick, () => 0);
}
let coinTick = 0;
if (typeof window !== "undefined") CoinLedger.subscribe(() => (coinTick += 1));
