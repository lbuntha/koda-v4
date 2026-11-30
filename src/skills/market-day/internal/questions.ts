import type { RoundQuestion } from "../../kit";
import { isPractice, modeAt, type PracticeSetup } from "../../kit/practice";
import { tx } from "./i18n";
import { ITEMS, type ItemId } from "./items";
import {
  NOTES,
  RIEL_STEPS_PER_DOLLAR,
  amountIn,
  breakDown,
  fewestFrom,
  fewestNotes,
  money,
  pick,
  randInt,
  roundTo,
  seededRandom,
  shuffle,
  sum,
  typed,
  units,
  waysToPay,
  type Currency,
} from "./money";

/**
 * Market Day's questions: every mode, both currencies, one builder.
 *
 * A lesson is a spec. `buildQuestion` turns it into a question with fresh
 * numbers each play; the activity draws what it is given and judges the answer
 * against fields worked out here, never against its own arithmetic.
 */

export type Engine = "notes" | "pay" | "stall" | "till";

export type Mode =
  | "name" | "order-notes" | "count"
  | "single" | "mixed" | "fewest" | "two-ways" | "change-build"
  | "read" | "compare" | "order" | "enough" | "budget" | "budget-pair" | "deal"
  | "total" | "estimate" | "check" | "change" | "check-change" | "save"
  | "convert" | "pay-dollar" | "mix-total";

export const ENGINE_OF: Record<Mode, Engine> = {
  name: "notes", "order-notes": "notes", count: "notes",
  single: "pay", mixed: "pay", fewest: "pay", "two-ways": "pay", "change-build": "pay",
  read: "stall", compare: "stall", order: "stall", enough: "stall", budget: "stall", "budget-pair": "stall", deal: "stall",
  total: "till", estimate: "till", check: "till", change: "till", "check-change": "till", save: "till",
  convert: "till", "pay-dollar": "till", "mix-total": "till",
};

export const MODES = Object.keys(ENGINE_OF) as Mode[];

export type Stage = "C" | "P" | "A";
export type AnswerKind = "choice" | "order" | "select" | "tray" | "pad";

export interface MarketSetup extends PracticeSetup {
  mode?: Mode;
  modes?: Mode[];
  /** Cycled per question: riel, dollars, riel… Exchange modes ignore it. */
  currencies?: Currency[];
  stage?: Stage;
  /** Note sizes in play, in steps (1 = 100 ៛ or $1). */
  notes?: number[];
  /** Price range, in steps. */
  price?: [number, number];
  /** How many choice cards. */
  choices?: number;
  /** How many items on the stall or in the basket. */
  items?: number;
  /** How the answer is given where a mode allows both. */
  answer?: "choices" | "pad";
  /** compare: "more", "less" or both in turn. */
  ask?: "more" | "less" | "mixed";
  questionsPerRound?: number;
  /** Tests pin the numbers with this; a real round draws a fresh seed. */
  seed?: string;
}

/** The defaults a mode plays with — what practice uses, and what a lesson overrides. */
const DEFAULTS: Record<Mode, Partial<MarketSetup>> = {
  name: { notes: [1, 5, 10, 20, 50, 100], choices: 4, stage: "C" },
  "order-notes": { notes: [1, 5, 10, 20, 50, 100], items: 3, stage: "C" },
  count: { notes: [1, 5, 10], stage: "C" },
  single: { notes: [1, 5, 10], price: [1, 10], stage: "C" },
  mixed: { notes: [1, 5, 10], price: [3, 20], stage: "C" },
  fewest: { notes: [1, 5, 10, 20], price: [6, 50], stage: "C" },
  "two-ways": { notes: [1, 5, 10, 20], price: [6, 40], stage: "C" },
  "change-build": { notes: [1, 5], price: [2, 9], stage: "C" },
  read: { price: [5, 95], items: 3, stage: "P" },
  compare: { price: [3, 60], ask: "mixed", stage: "P" },
  order: { price: [3, 60], items: 3, stage: "P" },
  enough: { price: [5, 60], stage: "A" },
  budget: { price: [5, 40], items: 4, stage: "C" },
  "budget-pair": { price: [5, 40], items: 4, stage: "P" },
  deal: { price: [4, 20], stage: "A" },
  total: { price: [1, 40], items: 2, stage: "P", answer: "choices" },
  estimate: { price: [8, 45], items: 2, stage: "A" },
  check: { price: [3, 30], items: 3, stage: "A" },
  change: { price: [11, 19], stage: "P", answer: "choices" },
  "check-change": { price: [11, 45], stage: "A" },
  save: { price: [15, 40], stage: "P" },
  convert: { stage: "A" },
  "pay-dollar": { price: [10, 35], stage: "A", answer: "choices" },
  "mix-total": { price: [5, 35], stage: "A" },
};

export interface Shown {
  key: string;
  item: ItemId;
  /** Steps, in the question's currency unless `currency` says otherwise. */
  price: number;
  currency?: Currency;
}

export interface Choice {
  value: string;
  label: string;
  /** The words a screen reader or the voice says, when they differ from the label. */
  spoken?: string;
  /** Drawn as a note of this many steps. */
  note?: number;
  /** Drawn as this item. */
  item?: ItemId;
  /** The tag under an item card. */
  price?: string;
}

export interface MarketQuestion extends RoundQuestion {
  mode: Mode;
  engine: Engine;
  currency: Currency;
  stage: Stage;
  kind: AnswerKind;
  prompt: string;
  /** The prompt with "៛" and "$" turned into words, for reading aloud. */
  spoken: string;
  items: Shown[];
  /** Notes the child pays from (pay) or owns (budget), in steps. */
  wallet: number[];
  /** budget / enough: the money the child has, in steps. */
  have?: number;
  /** pay: what the tray must make. */
  target?: number;
  price?: number;
  /** A note the customer handed over, and its currency (change, pay-dollar). */
  paid?: number;
  paidCurrency?: Currency;
  /** check-change: the change the seller gave. */
  given?: number;
  choices: Choice[];
  /** choice: the right value. */
  answer?: string;
  /** order: the right sequence of values. */
  order?: string[];
  /** select: the right set (budget) — budget-pair is judged by its rule instead. */
  select?: string[];
  /** count: the pile. */
  pile?: { note: number; count: number };
  /** check: the receipt's written total. */
  receiptTotal?: number;
  /** change (pictures): the count-up strip, in steps. */
  strip?: { from: number; to: number };
  /** save: a note a day into the jar. */
  jar?: { per: number; goal: number; days: number };
  /** deal: two offers for buying `need` of one item. */
  deal?: { need: number; bundle: { count: number; price: number }; each: number };
  /** pad / two-currency answers: the answer in steps, and the currency it is typed in. */
  answerSteps?: number;
  answerCurrency?: Currency;
  /** pay fewest: how many notes the fewest payment uses. */
  fewest?: number;
}

/* ---------- words ---------- */

/** "1,500 riel" / "15 dollars", in the language on screen. */
export function spokenMoney(steps: number, c: Currency): string {
  const n = units(steps, c).toLocaleString("en-US");
  return tx(c === "KHR" ? "say.riel" : n === "1" ? "say.dollar" : "say.dollars", { n });
}

/** Turn every "1,500 ៛" and "$15" in a sentence into words. */
export function speakable(text: string): string {
  return text
    .replace(/\$([\d,]+)/g, (_, n: string) => tx(n === "1" ? "say.dollar" : "say.dollars", { n }))
    .replace(/([\d,]+) ៛/g, (_, n: string) => tx("say.riel", { n }));
}

export const itemName = (id: ItemId): string => tx(`item.${id}`);

/* ---------- building ---------- */

export const setupFor = (setup: MarketSetup, mode: Mode): MarketSetup =>
  isPractice(setup) ? { ...DEFAULTS[mode], ...setup, ...DEFAULTS[mode], practice: true } : { ...DEFAULTS[mode], ...setup };

export const modeOf = (setup: MarketSetup, index: number): Mode => modeAt<Mode>(setup, index, setup.mode ?? "mixed");

export const currencyOf = (setup: MarketSetup, index: number): Currency => {
  const cycle = setup.currencies?.length ? setup.currencies : (["KHR", "USD"] as Currency[]);
  return cycle[(index - 1) % cycle.length];
};

const items = (rand: () => number, n: number): ItemId[] => shuffle(rand, ITEMS).slice(0, n);

/** n distinct prices in a range, none within `gap` steps of another. */
function prices(rand: () => number, n: number, range: [number, number], gap = 1): number[] {
  for (let tries = 0; tries < 200; tries += 1) {
    const out: number[] = [];
    while (out.length < n) out.push(amountIn(rand, range));
    const sorted = [...out].sort((a, b) => a - b);
    if (sorted.every((p, i) => i === 0 || p - sorted[i - 1] >= gap)) return out;
  }
  return Array.from({ length: n }, (_, i) => range[0] + i * gap);
}

/** A price that reads like `p` at a glance: the same digits, swapped. */
export function lookAlike(p: number, c: Currency, range: [number, number]): number | null {
  const s = String(units(p, c));
  if (s.length < 2) return null;
  const swapped = Number(s.split("").reverse().join("")) / (c === "KHR" ? 100 : 1);
  return Number.isInteger(swapped) && swapped !== p && swapped >= 1 && swapped <= Math.max(range[1], 100) ? swapped : null;
}

/** Wrong answers that look like slips, never negative, never the answer. */
function nearMisses(rand: () => number, answer: number, n: number, steps: number[]): number[] {
  const pool = shuffle(rand, [...new Set(steps.flatMap((s) => [answer - s, answer + s]))].filter((v) => v > 0 && v !== answer));
  const out = pool.slice(0, n);
  let k = 1;
  while (out.length < n) {
    const v = answer + k * (out.length % 2 === 0 ? 1 : -1) * 3;
    if (v > 0 && v !== answer && !out.includes(v)) out.push(v);
    k += 1;
  }
  return out;
}

const moneyChoices = (rand: () => number, answer: number, wrong: number[], c: Currency): Choice[] =>
  shuffle(rand, [answer, ...wrong]).map((v) => ({ value: String(v), label: money(v, c), spoken: spokenMoney(v, c) }));

const itemChoice = (s: Shown, c: Currency): Choice => ({
  value: s.key,
  label: itemName(s.item),
  spoken: `${itemName(s.item)}, ${spokenMoney(s.price, c)}`,
  item: s.item,
  price: money(s.price, c),
});

/** Notes from `notes` that pay `amount`, plus spare notes so the answer is never "tap everything". */
function walletFor(rand: () => number, amount: number, notes: number[], spares: number): number[] {
  const base = fewestNotes(amount, notes);
  const extra = Array.from({ length: spares }, () => pick(rand, notes.filter((n) => n <= Math.max(amount, notes[0]))));
  return [...base, ...extra].sort((a, b) => b - a);
}

export function buildQuestion(setupIn: MarketSetup, index: number, seed: string): MarketQuestion {
  const mode = modeOf(setupIn, index);
  const setup = setupFor(setupIn, mode);
  const exchange = mode === "convert" || mode === "pay-dollar" || mode === "mix-total";
  const c: Currency = exchange ? "KHR" : currencyOf(setupIn, index);
  const rand = seededRandom(`${setupIn.seed ?? seed}:${index}:${mode}:${c}`);
  const notes = (setup.notes ?? [...NOTES]).slice().sort((a, b) => a - b);
  const range = setup.price ?? [1, 20];
  const nChoices = setup.choices ?? 3;
  const stage = setup.stage ?? "C";
  const m = (s: number) => money(s, c);

  const base = {
    id: `${seed}-${index}`,
    taskKind: mode,
    mode,
    engine: ENGINE_OF[mode],
    currency: c,
    stage,
    items: [] as Shown[],
    wallet: [] as number[],
    choices: [] as Choice[],
  };
  const finish = (q: Partial<MarketQuestion> & { kind: AnswerKind; prompt: string }): MarketQuestion => {
    const full = { ...base, ...q } as MarketQuestion;
    full.spoken = speakable(full.prompt);
    return full;
  };

  switch (mode) {
    case "name": {
      const target = pick(rand, notes);
      const others = shuffle(rand, notes.filter((n) => n !== target)).slice(0, Math.min(nChoices, notes.length) - 1);
      const choices = shuffle(rand, [target, ...others]).map((n) => ({ value: String(n), label: m(n), spoken: spokenMoney(n, c), note: n }));
      return finish({ kind: "choice", prompt: tx("prompt.name", { amount: m(target) }), choices, answer: String(target), expected: m(target) });
    }
    case "order-notes": {
      const picked = shuffle(rand, notes).slice(0, Math.min(setup.items ?? 3, notes.length));
      const choices = picked.map((n) => ({ value: String(n), label: m(n), spoken: spokenMoney(n, c), note: n }));
      const order = [...picked].sort((a, b) => a - b).map(String);
      return finish({ kind: "order", prompt: tx("prompt.orderNotes"), choices, order, expected: order.map((v) => m(Number(v))).join(" < ") });
    }
    case "count": {
      const note = pick(rand, notes);
      const count = randInt(rand, 2, Math.min(10, Math.floor(100 / note)));
      const total = note * count;
      const wrong = [total - note, total + note, total + 2 * note].filter((v) => v > 0 && v !== total).slice(0, nChoices - 1);
      return finish({
        kind: "choice",
        prompt: tx("prompt.count", { amount: m(note) }),
        pile: { note, count },
        choices: moneyChoices(rand, total, wrong, c),
        answer: String(total),
        expected: m(total),
      });
    }
    case "single": {
      const note = pick(rand, notes.filter((n) => n <= range[1]));
      const k = randInt(rand, 1, Math.max(1, Math.min(9, Math.floor(range[1] / note))));
      const price = note * k;
      const item = pick(rand, ITEMS);
      return finish({
        kind: "tray",
        prompt: tx("prompt.pay", { item: itemName(item), amount: m(price) }),
        items: [{ key: "i0", item, price }],
        price,
        target: price,
        wallet: Array(k + randInt(rand, 1, 2)).fill(note),
        expected: m(price),
      });
    }
    case "mixed":
    case "fewest":
    case "two-ways": {
      for (let tries = 0; tries < 300; tries += 1) {
        const price = amountIn(rand, range);
        const best = fewestNotes(price, notes);
        let wallet: number[];
        if (mode === "mixed") {
          wallet = walletFor(rand, price, notes, 2);
        } else {
          // Break one of the big notes into smaller ones, so there is a longer way to pay.
          const breakable = best.filter((n) => n > notes[0]);
          if (!breakable.length) continue;
          const broken = pick(rand, breakable);
          wallet = [...best, ...breakDown(broken, notes), pick(rand, notes.filter((n) => n < broken))].sort((a, b) => b - a);
        }
        if (wallet.length > 9 || sum(wallet) === price) continue;
        const fewest = fewestFrom(price, wallet);
        if (!fewest) continue;
        if (mode !== "mixed" && waysToPay(price, wallet).length < 2) continue;
        const item = pick(rand, ITEMS);
        return finish({
          kind: "tray",
          prompt: tx(mode === "fewest" ? "prompt.fewest" : mode === "two-ways" ? "prompt.twoWays" : "prompt.pay", { item: itemName(item), amount: m(price) }),
          items: [{ key: "i0", item, price }],
          price,
          target: price,
          wallet,
          fewest: fewest.length,
          expected: mode === "fewest" ? `${m(price)} · ${fewest.length}` : m(price),
        });
      }
      throw new Error(`market-day: no ${mode} question in ${range.join("–")}`);
    }
    case "change-build": {
      const price = amountIn(rand, range);
      const paid = NOTES.find((n) => n > price && n >= 10) ?? 100;
      const change = paid - price;
      const till = walletFor(rand, change, notes, 2);
      const item = pick(rand, ITEMS);
      return finish({
        kind: "tray",
        prompt: tx("prompt.changeBuild", { item: itemName(item), price: m(price), paid: m(paid) }),
        items: [{ key: "i0", item, price }],
        price,
        paid,
        paidCurrency: c,
        target: change,
        wallet: till,
        expected: m(change),
      });
    }
    case "read": {
      const n = setup.items ?? 3;
      const ids = items(rand, n);
      const target = amountIn(rand, range);
      const twin = lookAlike(target, c, range);
      const rest = prices(rand, n, range, 3).filter((p) => p !== target && p !== twin);
      const ps = shuffle(rand, [target, ...(twin !== null ? [twin] : []), ...rest].slice(0, n));
      const shown = ids.map((item, i) => ({ key: `i${i}`, item, price: ps[i] }));
      const right = shown.find((s) => s.price === target)!;
      return finish({
        kind: "choice",
        prompt: tx("prompt.read", { amount: m(target) }),
        items: shown,
        choices: shown.map((s) => itemChoice(s, c)),
        answer: right.key,
        expected: itemName(right.item),
      });
    }
    case "compare": {
      const ask = setup.ask === "mixed" || !setup.ask ? (index % 2 === 1 ? "more" : "less") : setup.ask;
      const [a, b] = prices(rand, 2, range, 2);
      const ids = items(rand, 2);
      const shown = ids.map((item, i) => ({ key: `i${i}`, item, price: [a, b][i] }));
      const right = shown.reduce((x, y) => ((ask === "more" ? y.price > x.price : y.price < x.price) ? y : x));
      return finish({
        kind: "choice",
        prompt: tx(ask === "more" ? "prompt.more" : "prompt.less"),
        items: shown,
        choices: shown.map((s) => itemChoice(s, c)),
        answer: right.key,
        expected: itemName(right.item),
      });
    }
    case "order": {
      const n = setup.items ?? 3;
      // Two prices share the leading digit, so reading only the first digit is not enough.
      const first = amountIn(rand, [Math.max(range[0], 10), range[1]]);
      const near = Math.min(range[1], first + randInt(rand, 1, 5));
      const pool = [...new Set([first, near, ...prices(rand, n + 2, range, 2)])].slice(0, n);
      const ids = items(rand, n);
      const shown = ids.map((item, i) => ({ key: `i${i}`, item, price: pool[i] }));
      const order = [...shown].sort((x, y) => x.price - y.price).map((s) => s.key);
      return finish({
        kind: "order",
        prompt: tx("prompt.order"),
        items: shown,
        choices: shown.map((s) => itemChoice(s, c)),
        order,
        expected: [...shown].sort((x, y) => x.price - y.price).map((s) => m(s.price)).join(" < "),
      });
    }
    case "enough": {
      const have = amountIn(rand, range);
      const yes = index % 2 === 1;
      const lo = Math.max(1, have - 15);
      const price = yes ? randInt(rand, lo, have) : randInt(rand, have + 1, have + 15);
      const item = pick(rand, ITEMS);
      return finish({
        kind: "choice",
        prompt: tx("prompt.enough", { have: m(have), item: itemName(item) }),
        items: [{ key: "i0", item, price }],
        have,
        choices: [
          { value: "yes", label: tx("answer.yes") },
          { value: "no", label: tx("answer.no") },
        ],
        answer: yes ? "yes" : "no",
        expected: yes ? "yes" : "no",
      });
    }
    case "budget":
    case "budget-pair": {
      const n = setup.items ?? 4;
      for (let tries = 0; tries < 300; tries += 1) {
        const have = roundTo(amountIn(rand, range), 5) || 5;
        const ps = prices(rand, n, [Math.max(1, Math.floor(have / 4)), Math.floor(have * 1.6)], 2);
        const ids = items(rand, n);
        const shown = ids.map((item, i) => ({ key: `i${i}`, item, price: ps[i] }));
        const fits = shown.filter((s) => s.price <= have);
        if (mode === "budget") {
          if (fits.length < 1 || fits.length === n) continue;
          return finish({
            kind: "select",
            prompt: tx("prompt.budget", { have: m(have) }),
            items: shown,
            have,
            wallet: fewestNotes(have),
            choices: shown.map((s) => itemChoice(s, c)),
            select: fits.map((s) => s.key).sort(),
            expected: fits.map((s) => itemName(s.item)).join(", "),
          });
        }
        const pairs: string[][] = [];
        const over: string[][] = [];
        for (let i = 0; i < n; i += 1) for (let j = i + 1; j < n; j += 1) {
          const pair = [shown[i].key, shown[j].key];
          const total = shown[i].price + shown[j].price;
          if (total <= have) pairs.push(pair);
          else if (total - have <= 5) over.push(pair);
        }
        if (!pairs.length || !over.length || pairs.length > 3) continue;
        return finish({
          kind: "select",
          prompt: tx("prompt.budgetPair", { have: m(have) }),
          items: shown,
          have,
          wallet: fewestNotes(have),
          choices: shown.map((s) => itemChoice(s, c)),
          expected: pairs.map((p) => p.map((k) => itemName(shown.find((s) => s.key === k)!.item)).join(" + ")).join(" | "),
        });
      }
      throw new Error(`market-day: no ${mode} question`);
    }
    case "deal": {
      for (let tries = 0; tries < 200; tries += 1) {
        const each = amountIn(rand, range);
        const count = 2;
        const bundlePrice = each * count + (rand() < 0.5 ? -randInt(rand, 1, 3) : randInt(rand, 1, 3));
        if (bundlePrice <= 0 || bundlePrice === each * count) continue;
        const item = pick(rand, ITEMS);
        const bundleCheaper = bundlePrice < each * count;
        return finish({
          kind: "choice",
          prompt: tx("prompt.deal", { item: itemName(item) }),
          items: [{ key: "i0", item, price: each }],
          deal: { need: count, bundle: { count, price: bundlePrice }, each },
          choices: [
            { value: "bundle", label: tx("deal.bundle", { count, price: m(bundlePrice) }), spoken: speakable(tx("deal.bundle", { count, price: m(bundlePrice) })) },
            { value: "each", label: tx("deal.each", { price: m(each) }), spoken: speakable(tx("deal.each", { price: m(each) })) },
          ],
          answer: bundleCheaper ? "bundle" : "each",
          expected: bundleCheaper ? m(bundlePrice) : m(each * count),
        });
      }
      throw new Error("market-day: no deal question");
    }
    case "total": {
      const n = setup.items ?? 2;
      const ps = Array.from({ length: n }, () => amountIn(rand, range));
      const ids = items(rand, n);
      const shown = ids.map((item, i) => ({ key: `i${i}`, item, price: ps[i] }));
      const total = sum(ps);
      const pad = setup.answer === "pad";
      return finish({
        kind: pad ? "pad" : "choice",
        prompt: tx(n === 2 ? "prompt.total2" : "prompt.total3"),
        items: shown,
        choices: pad ? [] : moneyChoices(rand, total, nearMisses(rand, total, nChoices - 1, [1, 5, 10]), c),
        answer: String(total),
        answerSteps: total,
        answerCurrency: c,
        expected: m(total),
      });
    }
    case "estimate": {
      const n = setup.items ?? 2;
      for (let tries = 0; tries < 200; tries += 1) {
        const ps = Array.from({ length: n }, () => amountIn(rand, range));
        const total = sum(ps);
        if (total % 10 === 5 || total % 10 === 0) continue; // no ties, no already-round totals
        const near = roundTo(total, 10);
        const ids = items(rand, n);
        const shown = ids.map((item, i) => ({ key: `i${i}`, item, price: ps[i] }));
        const wrong = [near - 10, near + 10].filter((v) => v > 0);
        if (wrong.length < 2) wrong.push(near + 20);
        return finish({
          kind: "choice",
          prompt: tx("prompt.estimate", { to: m(10) }),
          items: shown,
          choices: moneyChoices(rand, near, wrong, c),
          answer: String(near),
          expected: m(near),
        });
      }
      throw new Error("market-day: no estimate question");
    }
    case "check": {
      const n = setup.items ?? 3;
      const ps = Array.from({ length: n }, () => amountIn(rand, range));
      const ids = items(rand, n);
      const shown = ids.map((item, i) => ({ key: `i${i}`, item, price: ps[i] }));
      const total = sum(ps);
      const right = index % 2 === 0;
      const written = right ? total : total + (rand() < 0.5 ? -1 : 1) * pick(rand, [1, 2, 5, 10].filter((d) => total - d > 0));
      return finish({
        kind: "choice",
        prompt: tx("prompt.check"),
        items: shown,
        receiptTotal: written,
        choices: [
          { value: "right", label: tx("answer.totalRight") },
          { value: "wrong", label: tx("answer.totalWrong") },
        ],
        answer: right ? "right" : "wrong",
        expected: m(total),
      });
    }
    case "change":
    case "pay-dollar": {
      const dollar = mode === "pay-dollar";
      const price = amountIn(rand, range);
      const paid = dollar ? RIEL_STEPS_PER_DOLLAR : (NOTES.find((n) => n > price && n >= 20) ?? 100);
      const change = paid - price;
      const pad = setup.answer === "pad";
      const item = pick(rand, ITEMS);
      const strip = !pad && change <= 10 && setup.stage === "P" ? { from: price, to: paid } : undefined;
      return finish({
        kind: pad ? "pad" : "choice",
        prompt: dollar
          ? tx("prompt.payDollar", { item: itemName(item), price: m(price) })
          : tx("prompt.change", { item: itemName(item), price: m(price), paid: m(paid) }),
        items: [{ key: "i0", item, price }],
        price,
        paid: dollar ? 1 : paid,
        paidCurrency: dollar ? "USD" : c,
        strip,
        choices: pad ? [] : moneyChoices(rand, change, nearMisses(rand, change, nChoices - 1, [1, 5, 10]), c),
        answer: String(change),
        answerSteps: change,
        answerCurrency: c,
        expected: m(change),
      });
    }
    case "check-change": {
      // At least 3 back, so a short change of 1, 2 or 5 can still be offered.
      let price = amountIn(rand, range);
      while ((NOTES.find((n) => n > price && n >= 20) ?? 100) - price < 3) price -= 1;
      const paid = NOTES.find((n) => n > price && n >= 20) ?? 100;
      const change = paid - price;
      const short = index % 2 === 1 ? pick(rand, [1, 2, 5].filter((s) => s < change)) : 0;
      const given = change - short;
      const misses = [...new Set([1, 2, 5, 10].filter((s) => s < change))];
      const shortChoices = shuffle(rand, misses.filter((s) => s !== short)).slice(0, 2);
      if (short) shortChoices[0] = short;
      const choices: Choice[] = [
        { value: "0", label: tx("answer.changeRight") },
        ...shuffle(rand, shortChoices).map((s) => ({ value: String(s), label: tx("answer.missing", { amount: m(s) }), spoken: speakable(tx("answer.missing", { amount: m(s) })) })),
      ];
      const item = pick(rand, ITEMS);
      return finish({
        kind: "choice",
        prompt: tx("prompt.checkChange", { item: itemName(item), price: m(price), paid: m(paid), given: m(given) }),
        items: [{ key: "i0", item, price }],
        price,
        paid,
        paidCurrency: c,
        given,
        wallet: fewestNotes(given),
        choices,
        answer: String(short),
        expected: short ? `${tx("answer.missing", { amount: m(short) })}` : tx("answer.changeRight"),
      });
    }
    case "save": {
      const per = pick(rand, [5, 10]);
      const days = randInt(rand, 3, 8);
      const goal = per * days - (rand() < 0.5 ? 0 : randInt(rand, 1, per - 1));
      const item = pick(rand, ITEMS);
      const wrong = [days - 1, days + 1].filter((d) => d > 0);
      return finish({
        kind: "choice",
        prompt: tx("prompt.save", { per: m(per), item: itemName(item) }),
        items: [{ key: "i0", item, price: goal }],
        price: goal,
        jar: { per, goal, days },
        choices: shuffle(rand, [days, ...wrong]).map((d) => ({ value: String(d), label: tx("answer.days", { count: d }) })),
        answer: String(days),
        expected: tx("answer.days", { count: days }),
      });
    }
    case "convert": {
      const dollars = randInt(rand, 1, 3);
      const riel = dollars * RIEL_STEPS_PER_DOLLAR;
      const toRiel = index % 2 === 1;
      if (toRiel) {
        const wrong = [(dollars + 1) * RIEL_STEPS_PER_DOLLAR, dollars * 10, Math.max(1, dollars - 1) * RIEL_STEPS_PER_DOLLAR].filter((v) => v !== riel);
        return finish({
          kind: "choice",
          prompt: tx("prompt.toRiel", { dollars: money(dollars, "USD") }),
          paid: dollars,
          paidCurrency: "USD",
          choices: moneyChoices(rand, riel, [...new Set(wrong)].slice(0, 2), "KHR"),
          answer: String(riel),
          expected: money(riel, "KHR"),
        });
      }
      const choices = shuffle(rand, [1, 2, 3, 4].filter((d) => d !== dollars).slice(0, 2).concat(dollars)).map((d) => ({
        value: String(d),
        label: money(d, "USD"),
        spoken: spokenMoney(d, "USD"),
      }));
      return finish({
        kind: "choice",
        prompt: tx("prompt.toDollars", { riel: money(riel, "KHR") }),
        paid: riel,
        paidCurrency: "KHR",
        choices,
        answer: String(dollars),
        expected: money(dollars, "USD"),
      });
    }
    case "mix-total": {
      const dollars = randInt(rand, 1, 2);
      const riel = amountIn(rand, range);
      const total = dollars * RIEL_STEPS_PER_DOLLAR + riel;
      const item = pick(rand, ITEMS);
      const other = pick(rand, ITEMS.filter((i) => i !== item));
      return finish({
        kind: "choice",
        prompt: tx("prompt.mixTotal", { a: itemName(item), b: itemName(other) }),
        items: [
          { key: "i0", item, price: dollars, currency: "USD" },
          { key: "i1", item: other, price: riel },
        ],
        paidCurrency: "USD",
        choices: moneyChoices(rand, total, [dollars + riel, total + 10].filter((v) => v !== total), "KHR"),
        answer: String(total),
        expected: money(total, "KHR"),
      });
    }
  }
}

/** The answer of a pad question as typed text, for the log. */
export const typedAnswer = (q: MarketQuestion): string =>
  q.answerSteps === undefined ? "" : typed(q.answerSteps, q.answerCurrency ?? q.currency);

/** Whether a set of selected keys is a right budget-pair answer. */
export function pairFits(q: MarketQuestion, keys: string[]): boolean {
  if (keys.length !== 2 || q.have === undefined) return false;
  const total = keys.reduce((a, k) => a + (q.items.find((s) => s.key === k)?.price ?? Infinity), 0);
  return total <= q.have;
}
