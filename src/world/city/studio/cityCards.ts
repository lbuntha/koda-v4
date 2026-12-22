/**
 * SC12a · City Studio cards: what one is, and the rules the Studio and the
 * phone share. The server (app/routers/city_cards.py) checks the same rules
 * and is what refuses.
 *
 * A card belongs to one City place, or to the street signs: a fact, a
 * question with 2 to 4 choices, or a small thing to try. Its words are one
 * text per language code (src/lib/contentLanguages.ts), so a new language
 * needs no code change. Cards never pay coins, XP, minutes or a plan step
 * (the SC4 credit rule), and nothing about them is written to a learner's
 * record: a phone keeps its own "seen" marks, by card id.
 */
import { isAgeRange, type AgeRange } from "../../../lib/ages";
import { cleanTexts, isBlank, missingIn, type Texts } from "../../../lib/contentLanguages";
import type { Topic } from "../../../lib/topics";

export type CardKind = "fact" | "question" | "try";
export const CARD_KINDS: readonly CardKind[] = ["fact", "question", "try"];

/** The street signs, then the City's places (places.ts). Same list as the server's PLACES. */
export const CARD_PLACES = [
  "signs", "home", "school", "library", "science", "art", "shop", "community", "cityhall", "funpark", "adventure", "cafe", "sports", "ai",
] as const;
export type CardPlace = (typeof CARD_PLACES)[number];

export type CardStatus = "draft" | "published" | "off";

export interface CityCard {
  /** Stays the same for good: a child's "seen" marks are kept by id. */
  id: string;
  kind: CardKind;
  place: CardPlace;
  topics: Topic[];
  /** Who it is for, `[min, max]` in years; null on a draft that has none yet. */
  ages: AgeRange | null;
  text: Texts;
  /** A question's choices; `answer` is the right one's index. */
  choices: { text: Texts }[];
  answer: number | null;
  /** Shown after a right answer. Optional. */
  after: Texts;
  /** An Art id, a Koda drawing (`rebus-…`) or an uploaded photo (`photo-…`); "" for none. */
  picture: string;
}

/** A Studio row: the card and where it stands. */
export interface StudioCard extends CityCard {
  status: CardStatus;
  issues: CardIssue[];
  createdBy?: string;
  seeded?: boolean;
  publishedAt?: string;
}

export type CardIssue = "text" | "choices" | "answer" | "after" | "ages";

export const blankCard = (place: CardPlace = "school"): CityCard => ({
  id: "",
  kind: "fact",
  place,
  topics: [],
  ages: null,
  text: {},
  choices: [{ text: {} }, { text: {} }],
  answer: null,
  after: {},
  picture: "",
});

/** Every reason a card may not go live, in the server's order. */
export function issuesOf(card: CityCard, needed: readonly string[]): CardIssue[] {
  const out: CardIssue[] = [];
  if (missingIn(card.text, needed).length) out.push("text");
  if (card.kind === "question") {
    const choices = card.choices ?? [];
    if (choices.length < 2 || choices.length > 4 || choices.some((c) => missingIn(c.text, needed).length)) out.push("choices");
    if (card.answer == null || card.answer < 0 || card.answer >= choices.length) out.push("answer");
  }
  if (!isBlank(card.after) && missingIn(card.after, needed).length) out.push("after");
  if (!isAgeRange(card.ages)) out.push("ages");
  return out;
}

/** What the server is sent: trimmed words; choices only on a question. */
export function cardBody(card: CityCard): Omit<CityCard, "id"> {
  const question = card.kind === "question";
  return {
    kind: card.kind,
    place: card.place,
    topics: card.topics,
    ages: card.ages,
    text: cleanTexts(card.text),
    choices: question ? card.choices.map((c) => ({ text: cleanTexts(c.text) })) : [],
    answer: question ? card.answer : null,
    after: question ? cleanTexts(card.after) : {},
    picture: card.picture,
  };
}

const isTexts = (v: unknown): v is Texts =>
  typeof v === "object" && v !== null && !Array.isArray(v) && Object.values(v).every((x) => typeof x === "string");

/** A card as a phone received it, or null when it is not one this version can show. */
export function parseCard(raw: unknown): CityCard | null {
  const x = raw as Record<string, unknown> | null;
  if (!x || typeof x.id !== "string" || !CARD_KINDS.includes(x.kind as CardKind) || !CARD_PLACES.includes(x.place as CardPlace)) return null;
  if (!isTexts(x.text) || isBlank(x.text)) return null;
  const choices = Array.isArray(x.choices) ? x.choices.filter((c) => isTexts((c as { text?: unknown })?.text)).map((c) => ({ text: (c as { text: Texts }).text })) : [];
  const answer = typeof x.answer === "number" ? x.answer : null;
  if (x.kind === "question" && (choices.length < 2 || answer == null || answer >= choices.length)) return null;
  return {
    id: x.id,
    kind: x.kind as CardKind,
    place: x.place as CardPlace,
    topics: Array.isArray(x.topics) ? (x.topics.filter((t) => typeof t === "string") as Topic[]) : [],
    ages: isAgeRange(x.ages) ? x.ages : null,
    text: x.text,
    choices,
    answer,
    after: isTexts(x.after) ? x.after : {},
    picture: typeof x.picture === "string" ? x.picture : "",
  };
}
