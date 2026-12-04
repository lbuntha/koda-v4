import type { Face } from "./faces";
import { covers, makeLayout, type LayoutName, type Slot } from "./layouts";
import { pick, randInt, shuffle, type Rand } from "./rng";
import { TOPICS, type Group, type Region, type TopicParams } from "./values";

/**
 * A Tile Match board: tiles stacked in layers, every one in a group.
 *
 * The board is dealt *backwards*. First a removal order is chosen in which
 * every tile is uncovered at the moment it is taken; then groups are written
 * onto that order, a few open at a time. Playing the order clears the board
 * with the tray never fuller than `maxOpen` part-groups, so every board has a
 * solution before the child sees it.
 */

export const TRAY_SIZE = 7;

export const THEMES: Record<string, string[]> = {
  fruit: ["apple", "banana", "coconut", "grape", "orange"].map((n) => `tile-match-fruit-${n}`),
  park: ["acorn", "bench", "butterfly", "daisy", "ladybug", "leaf", "picnic-basket", "robin", "umbrella", "watering-can"].map((n) => `tile-match-park-${n}`),
  reef: ["angelfish", "cowrie-shell", "hermit-crab", "jellyfish", "kelp-frond", "moray-eel", "sand-dollar", "sea-fan", "sea-turtle", "sea-urchin"].map((n) => `tile-match-reef-${n}`),
  farm: ["corn-cob", "horseshoe", "milk-pail", "piglet", "rooster", "rubber-boot", "sheep", "straw-bale", "tractor", "windmill"].map((n) => `tile-match-farm-${n}`),
};
export type ThemeName = keyof typeof THEMES;

export interface BoardSpec extends TopicParams {
  /** One topic, or several mixed on one board (practice). */
  topic?: string;
  topics?: string[];
  /** How many groups, min and max. */
  groups?: [number, number];
  /** Stack depth, min and max. */
  layers?: [number, number];
  layout?: LayoutName[];
  /** Look-alike groups, e.g. 3 × 4 beside 3 + 4. */
  decoys?: number;
  theme?: ThemeName[];
  /** At most this many groups half-collected at once on the dealt path. */
  maxOpen?: number;
  /** The first group's tiles are all uncovered from the start. */
  gentle?: boolean;
  /** Tiles in a group: 3 (default) or 4. Pair boards are always 2. */
  match?: 3 | 4;
}

export interface Tile {
  id: number;
  slot: Slot;
  /** Index into `board.groups`. */
  group: number;
  key: string;
  side?: "a" | "b";
  face: Face;
}

export interface Board {
  kind: "picture" | "equal" | "pair" | "property";
  /** Tiles that clear together: 3, or 2 for pairs. */
  size: number;
  groups: Group[];
  tiles: Tile[];
  theme: ThemeName;
  /** The dealt solution, tile ids in order. Kept for tests and the worked hint. */
  path: number[];
}

const topicsOf = (spec: BoardSpec): string[] => spec.topics ?? (spec.topic ? [spec.topic] : ["count"]);

/* ---------- groups ---------- */

/** Up to `size` faces, as many different kinds as the group has. */
function chooseFaces(rand: Rand, g: Group, size: number): Face[] {
  if (g.faces.length <= size) return g.faces;
  const out: Face[] = [];
  const kinds = new Set<string>();
  for (const f of shuffle(rand, g.faces)) if (out.length < size && !kinds.has(f.kind)) { out.push(f); kinds.add(f.kind); }
  for (const f of shuffle(rand, g.faces)) if (out.length < size && !out.includes(f)) out.push(f);
  return out;
}

function makeGroups(spec: BoardSpec, rand: Rand, region: Region, art: string[], count: number): { kind: Board["kind"]; size: number; groups: Group[] } {
  const names = topicsOf(spec);
  const kinds = new Set(names.map((n) => TOPICS[n]?.kind));
  if (names.some((n) => !TOPICS[n])) throw new Error(`Unknown Tile Match topic in ${names.join(", ")}`);
  if (kinds.size !== 1) throw new Error(`Tile Match topics on one board must clear the same way: ${names.join(", ")}`);
  const kind = [...kinds][0]!;
  const size = kind === "pair" ? 2 : kind === "property" ? 3 : spec.match === 4 ? 4 : 3;
  const texts = new Set<string>();
  const ctx = { rand, region, p: spec, art, used: texts };

  const groups: Group[] = [];
  const keys = new Set<string>();
  const accept = (g: Group | null): boolean => {
    if (!g) return false;
    const faces = kind === "pair" ? g.faces : chooseFaces(rand, g, size);
    if (faces.length < size) return false;
    // Pictures repeat on purpose; and a property ("even") can have several groups.
    const shared = kind === "property" || (kind === "picture" && keys.size >= art.length);
    if (!shared && keys.has(g.key)) return false;
    if (kind !== "picture" && faces.some((f) => texts.has(f.text))) return false;
    if (kind === "equal" && new Set(faces.map((f) => f.text)).size < faces.length) return false;
    keys.add(g.key);
    if (kind !== "picture") faces.forEach((f) => texts.add(f.text));
    groups.push({ ...g, faces });
    return true;
  };

  const decoys = Math.min(spec.decoys ?? 0, Math.floor(count / 2));
  for (let tries = 0; tries < 600 && groups.length < count - decoys; tries += 1) {
    accept(TOPICS[pick(rand, names)].make(ctx));
  }
  for (let tries = 0; tries < 60 && groups.length < count; tries += 1) {
    const of = pick(rand, groups.filter((g) => !g.decoyOf));
    const topic = names.map((n) => TOPICS[n]).find((t) => t.decoy);
    if (!topic?.decoy || !of) break;
    accept(topic.decoy(ctx, of));
  }
  for (let tries = 0; tries < 600 && groups.length < count; tries += 1) accept(TOPICS[pick(rand, names)].make(ctx));
  if (groups.length < count) throw new Error(`Tile Match could only make ${groups.length} of ${count} groups for ${names.join(", ")}`);
  return { kind, size, groups };
}

/* ---------- dealing ---------- */

/** Slots not covered by any other slot still in `alive`. */
export function freeAmong(slots: Map<number, Slot>, alive: Iterable<number>): number[] {
  const ids = [...alive];
  return ids.filter((id) => !ids.some((other) => other !== id && covers(slots.get(other)!, slots.get(id)!)));
}

/** A random order in which every slot is uncovered when it is taken. */
function removalOrder(rand: Rand, slots: Map<number, Slot>, ids: number[], firstFree = 0): number[] {
  const alive = new Set(ids);
  const startFree = new Set(freeAmong(slots, alive));
  const order: number[] = [];
  while (alive.size) {
    let free = freeAmong(slots, alive);
    if (order.length < firstFree) {
      const fromStart = free.filter((id) => startFree.has(id));
      if (fromStart.length) free = fromStart;
    }
    // Lean towards higher layers, so lower tiles open up over the game.
    const top = Math.max(...free.map((id) => slots.get(id)!.layer));
    const pool = rand() < 0.7 ? free.filter((id) => slots.get(id)!.layer === top) : free;
    const id = pick(rand, pool);
    order.push(id);
    alive.delete(id);
  }
  return order;
}

/**
 * Write groups onto a removal order. `open` lists groups already part-collected
 * (in the tray) with how many of their tiles are still to place; they are
 * finished first. Returns, per position, which group and which of its faces.
 */
function assign(rand: Rand, order: number[], todo: { group: number; faces: number[] }[], open: { group: number; faces: number[] }[], maxOpen: number): Map<number, { group: number; face: number }> {
  const out = new Map<number, { group: number; face: number }>();
  const live = open.map((o) => ({ group: o.group, faces: [...o.faces] })).filter((o) => o.faces.length);
  const queue = shuffle(rand, todo).map((o) => ({ group: o.group, faces: shuffle(rand, o.faces) }));
  for (const id of order) {
    const canOpen = queue.length > 0 && live.length < maxOpen;
    const useNew = live.length === 0 || (canOpen && rand() < 0.45);
    const target = useNew ? queue.shift()! : pick(rand, live);
    if (useNew) live.push(target);
    out.set(id, { group: target.group, face: target.faces.shift()! });
    if (target.faces.length === 0) live.splice(live.indexOf(target), 1);
  }
  return out;
}

export function buildBoard(spec: BoardSpec, rand: Rand, region: Region = "INTL"): Board {
  const theme = pick(rand, spec.theme ?? (Object.keys(THEMES) as ThemeName[]));
  const [gLo, gHi] = spec.groups ?? [4, 5];
  const count = randInt(rand, gLo, gHi);
  const { kind, size, groups } = makeGroups(spec, rand, region, THEMES[theme], count);
  const [lLo, lHi] = spec.layers ?? [2, 2];
  const slotsList = makeLayout(rand, count * size, randInt(rand, lLo, lHi), spec.layout);
  const slots = new Map(slotsList.map((s, i) => [i, s]));
  const ids = slotsList.map((_, i) => i);
  const order = removalOrder(rand, slots, ids, spec.gentle ? size : 0);
  const todo = groups.map((g, i) => ({ group: i, faces: g.faces.map((_, f) => f) }));
  const placed = assign(rand, order, todo, [], spec.gentle ? 1 : Math.max(1, spec.maxOpen ?? 2));
  const tiles = ids.map((id) => {
    const at = placed.get(id)!;
    const g = groups[at.group];
    return { id, slot: slots.get(id)!, group: at.group, key: g.key, side: g.sides?.[at.face], face: g.faces[at.face] };
  });
  return { kind, size, groups, tiles, theme, path: order };
}

/* ---------- play ---------- */

/** Ids of tiles on the board that nothing covers. */
export function freeTiles(board: Board, alive: ReadonlySet<number>): number[] {
  const slots = new Map(board.tiles.map((t) => [t.id, t.slot]));
  return freeAmong(slots, alive);
}

const pairs = (a: Tile, b: Tile, symmetric: boolean): boolean => a.key === b.key && (a.side !== b.side || symmetric);

/** The tiles in the tray that clear now, or null. */
export function clearable(board: Board, tray: Tile[]): Tile[] | null {
  if (board.size === 2) {
    for (let i = 0; i < tray.length; i += 1) {
      for (let j = i + 1; j < tray.length; j += 1) {
        if (pairs(tray[i], tray[j], Boolean(board.groups[tray[i].group].symmetric))) return [tray[i], tray[j]];
      }
    }
    return null;
  }
  const byKey = new Map<string, Tile[]>();
  for (const t of tray) byKey.set(t.key, [...(byKey.get(t.key) ?? []), t]);
  for (const list of byKey.values()) if (list.length >= board.size) return list.slice(0, board.size);
  return null;
}

/** Where a tile lands in the tray: beside others of its key, so a group sits together. */
export function trayInsert(tray: Tile[], tile: Tile): Tile[] {
  const last = tray.map((t) => t.key).lastIndexOf(tile.key);
  if (last < 0) return [...tray, tile];
  return [...tray.slice(0, last + 1), tile, ...tray.slice(last + 1)];
}

/** Would `tile` complete something with what is already in the tray? */
const wouldMatch = (board: Board, tray: Tile[], tile: Tile): boolean => clearable(board, [...tray, tile]) !== null;

/**
 * The worked hint: tiles to take next that finish a group, or null.
 *
 * First a group already started in the tray, then a whole group that is
 * uncovered right now. Either way the tray has room for it.
 */
export function hintGroup(board: Board, alive: ReadonlySet<number>, tray: Tile[]): number[] | null {
  // Best: a way to clear the whole board from here. Hint the moves it starts
  // with that can be tapped now, up to the first group it clears.
  const plan = solveFrom(board, alive, tray);
  if (plan?.length) {
    // Walk the plan to its first clear. If every tile of that run can be tapped
    // now and they all finish one group, name them together; else name the next tile.
    const free = new Set(freeTiles(board, alive));
    let held = [...tray];
    const run: number[] = [];
    for (const id of plan) {
      run.push(id);
      held = trayInsert(held, board.tiles[id]);
      const clear = clearable(board, held);
      if (clear) {
        const key = board.tiles[id].key;
        const together = run.every((r) => free.has(r) && board.tiles[r].key === key);
        return together ? run : [plan[0]];
      }
    }
    return [plan[0]];
  }
  return greedyHint(board, alive, tray);
}

/**
 * A move order that clears the board from this state, or null if none was
 * found within `budget` positions. Depth first, trying the likeliest moves
 * first: finish a group, add to one in the tray, then the value with the most
 * tiles showing. Positions already seen are skipped.
 */
export function solveFrom(board: Board, alive: ReadonlySet<number>, tray: Tile[], budget = 4000): number[] | null {
  const seen = new Set<string>();
  let spent = 0;
  const keyOf = (left: Set<number>, held: Tile[]) => `${[...left].sort((x, y) => x - y).join(",")}|${held.map((t) => t.id).sort((x, y) => x - y).join(",")}`;
  const walk = (left: Set<number>, held: Tile[]): number[] | null => {
    if (left.size === 0) return held.length === 0 ? [] : null;
    if (spent++ > budget) return null;
    const k = keyOf(left, held);
    if (seen.has(k)) return null;
    seen.add(k);
    const free = freeTiles(board, left).map((id) => board.tiles[id]);
    const inTray = (t: Tile) => held.filter((h) => h.key === t.key).length;
    const showing = (t: Tile) => free.filter((o) => o.key === t.key).length;
    const score = (t: Tile) => (wouldMatch(board, held, t) ? 1000 : 0) + inTray(t) * 50 + showing(t) * 10;
    for (const t of [...free].sort((x, y) => score(y) - score(x))) {
      let next = trayInsert(held, t);
      const clear = clearable(board, next);
      if (clear) {
        const gone = new Set(clear.map((c) => c.id));
        next = next.filter((h) => !gone.has(h.id));
      } else if (next.length >= TRAY_SIZE) continue;
      const rest = new Set(left);
      rest.delete(t.id);
      const tail = walk(rest, next);
      if (tail) return [t.id, ...tail];
      if (spent > budget) return null;
    }
    return null;
  };
  return walk(new Set(alive), [...tray]);
}

/** The old rule, when no full plan is found in time. */
function greedyHint(board: Board, alive: ReadonlySet<number>, tray: Tile[]): number[] | null {
  const free = freeTiles(board, alive).map((id) => board.tiles[id]);
  const room = TRAY_SIZE - tray.length;
  for (const started of tray) {
    const need = board.size - tray.filter((t) => (board.size === 2 ? pairs(started, t, true) : t.key === started.key)).length;
    const fits = free.filter((t) => (board.size === 2 ? pairs(started, t, Boolean(board.groups[started.group].symmetric)) : t.key === started.key));
    if (need > 0 && fits.length >= need && need <= room) return fits.slice(0, need).map((t) => t.id);
  }
  for (const a of free) {
    const set = [a];
    for (const b of free) if (b !== a && set.length < board.size && (board.size === 2 ? pairs(a, b, Boolean(board.groups[a.group].symmetric)) : b.key === a.key)) set.push(b);
    if (set.length === board.size && set.length <= room) return set.map((t) => t.id);
  }
  // Nothing whole is open. Continue a group in the tray if a tile can; else
  // start the group with the most tiles showing — or, failing that, take the
  // tile that uncovers the most.
  if (room <= 0) return null;
  const continuing = free.find((t) => tray.some((s) => wouldMatch(board, [s], t) || s.key === t.key));
  if (continuing) return [continuing.id];
  const showing = (t: Tile) => free.filter((o) => o.key === t.key).length;
  const best = [...free].sort((a, b) => showing(b) - showing(a) || uncovers(board, alive, b) - uncovers(board, alive, a))[0];
  if (!best) return null;
  const mates = free.filter((o) => o.key === best.key).slice(0, Math.min(room, board.size - 1));
  return mates.map((t) => t.id);
}

/** How many tiles taking `tile` would uncover. */
function uncovers(board: Board, alive: ReadonlySet<number>, tile: Tile): number {
  const before = new Set(freeTiles(board, alive));
  const after = new Set(alive);
  after.delete(tile.id);
  return freeTiles(board, after).filter((id) => !before.has(id)).length;
}

/**
 * Shuffle what the remaining tiles show, keeping their places.
 *
 * The same backwards deal runs on what is left: part-groups in the tray are
 * finished first, so a shuffled board can still be cleared from where the
 * child is — unless the tray is already too full for any order to save it.
 */
export function reshuffle(board: Board, alive: ReadonlySet<number>, tray: Tile[], rand: Rand): Board {
  const ids = [...alive];
  const slots = new Map(board.tiles.map((t) => [t.id, t.slot]));
  const order = removalOrder(rand, slots, ids);
  const byGroup = new Map<number, Tile[]>();
  for (const id of ids) {
    const t = board.tiles[id];
    byGroup.set(t.group, [...(byGroup.get(t.group) ?? []), t]);
  }
  const contents = new Map<number, Tile[]>();
  const open: { group: number; faces: number[] }[] = [];
  const todo: { group: number; faces: number[] }[] = [];
  for (const [group, list] of byGroup) {
    contents.set(group, list);
    const entry = { group, faces: list.map((_, i) => i) };
    (tray.some((t) => t.group === group) ? open : todo).push(entry);
  }
  const placed = assign(rand, order, todo, open, Math.max(1, open.length));
  const tiles = board.tiles.map((t) => {
    if (!alive.has(t.id)) return t;
    const at = placed.get(t.id)!;
    const from = contents.get(at.group)![at.face];
    return { ...t, group: from.group, key: from.key, side: from.side, face: from.face };
  });
  return { ...board, tiles, path: order };
}

export type PickMistake = "look_alike" | "near_value" | "spread";

/** What Koda says about a pick that is not helping, or null. Never an answer. */
export function classifyPick(board: Board, tray: Tile[], tile: Tile): PickMistake | null {
  if (board.kind === "picture") return null;
  if (tray.some((t) => t.key === tile.key)) return null;
  const g = board.groups[tile.group];
  if (g.decoyOf && tray.some((t) => t.key === g.decoyOf)) return "look_alike";
  if (tray.some((t) => board.groups[t.group].decoyOf === tile.key)) return "look_alike";
  const value = (k: string): number | null => (/^n-?\d+$/.test(k) ? Number(k.slice(1)) : null);
  const v = value(tile.key);
  if (v !== null && tray.some((t) => value(t.key) !== null && Math.abs(value(t.key)! - v) === 1)) return "near_value";
  if (new Set([...tray, tile].map((t) => t.key)).size >= 4) return "spread";
  return null;
}
