/**
 * SC12a · The City Studio cards this phone has, as the server last sent them,
 * and how a place picks one for a child.
 *
 * Kept so the City works offline: asked for when the City opens, with a
 * deadline, failing quietly. Before a phone has ever reached the server it
 * shows the 20 street-sign facts the app ships with. Showing a card leaves only
 * a private "seen" mark on this device (signCards.ts), never coins, XP or a
 * learner record (the SC4 credit rule).
 */
import { useSyncExternalStore } from "react";
import { accessToken, request } from "../../lib/sync";
import { fitsAge } from "../../lib/ages";
import { SIGN_CARDS, signArt } from "./signCards";
import { parseCard, type CardPlace, type CityCard } from "./studio/cityCards";

const KEY = "koda_city_cards_v1";
const DEADLINE_MS = 6_000;
const MIN_GAP_MS = 60_000;

/** The shipped street-sign facts as cards. */
export const SHIPPED_CARDS: readonly CityCard[] = SIGN_CARDS.map((s) => ({
  id: s.id, kind: "fact", place: "signs", topics: [], ages: null, text: { en: s.en, km: s.km },
  choices: [], answer: null, after: {}, picture: signArt(s),
}));

const listeners = new Set<() => void>();
let cached: readonly CityCard[] | null = null;
let lastAsked = 0;

function read(): readonly CityCard[] {
  if (cached) return cached;
  try {
    const raw = localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as unknown[]) : null;
    const cards = Array.isArray(list) ? list.map(parseCard).filter((c): c is CityCard => c !== null) : [];
    if (cards.length) return (cached = cards);
  } catch {
    /* a broken copy is the same as none */
  }
  return (cached = SHIPPED_CARDS);
}

export const cityCards = (): readonly CityCard[] => read();

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
};

export const useCityCards = (): readonly CityCard[] => useSyncExternalStore(subscribe, read, read);

/** Ask the server for the published cards. Quiet on failure; resolves either way. */
export async function refreshCityCards(force = false): Promise<void> {
  if (!force && Date.now() - lastAsked < MIN_GAP_MS) return;
  lastAsked = Date.now();
  try {
    const token = await accessToken();
    if (!token) return;
    const body = await request<{ cards: unknown[] }>("/city-cards", { token, timeoutMs: DEADLINE_MS });
    const cards = (body.cards ?? []).map(parseCard).filter((c): c is CityCard => c !== null);
    cached = cards.length ? cards : SHIPPED_CARDS;
    try {
      localStorage.setItem(KEY, JSON.stringify(body.cards ?? []));
    } catch {
      /* still good for this visit */
    }
    listeners.forEach((fn) => fn());
  } catch {
    /* offline: keep what we have */
  }
}

/** Test hook: forget the copy in memory. */
export const resetCityCards = () => { cached = null; lastAsked = 0; };

/**
 * The card a place shows this child, or null when it has none for them.
 *
 * Only that place's cards for the child's age (with the usual one-year
 * stretch). Cards the child has not seen come first; once all are seen they
 * come round again. Among those, cards on the child's interests come first
 * on most days, so they still meet other topics now and then. `slot` (a sign's
 * number, a visit count) and the day keep the pick steady for one look.
 */
export function pickCard(cards: readonly CityCard[], { place, age, interests = [], seen, day = new Date(), slot = 0, prefer }: {
  place: CardPlace;
  age?: number | null;
  interests?: readonly string[];
  seen: ReadonlySet<string>;
  day?: Date;
  slot?: number;
  /** A card to show if it fits (a sign shows the fact drawn on its face). */
  prefer?: string;
}): CityCard | null {
  const fit = cards.filter((c) => c.place === place && fitsAge(c.ages, age));
  if (!fit.length) return null;
  const wanted = prefer ? fit.find((c) => c.id === prefer) : undefined;
  if (wanted && !seen.has(wanted.id)) return wanted;
  const fresh = fit.filter((c) => !seen.has(c.id));
  let pool = fresh.length ? fresh : fit;
  const days = Math.floor(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()) / 86_400_000);
  const liked = pool.filter((c) => c.topics.some((t) => interests.includes(t)));
  if (liked.length && (days + slot) % 4 !== 0) pool = liked;
  if (wanted && pool.includes(wanted)) return wanted;
  return pool[(days * 7 + slot * 5) % pool.length];
}
