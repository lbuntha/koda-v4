import { pick, type Chain, type Step } from "./chain";
import { clock, duration, fractionWord, full, plain, type Display } from "./format";
import { tx } from "./i18n";

/**
 * Work-backwards stories. Each kind turns a chain into a few short sentences
 * whose numbers are the chain's own, so the story and the answer key cannot
 * disagree. The words live in the locale catalogs; only the choosing is here.
 */
export type StoryKind =
  | "start"          // one + or − change, start unknown
  | "two-changes"    // two or three + / − changes
  | "share"          // one × or ÷: bags of equal size, equal sharing
  | "money"          // earned and spent
  | "time"           // things that took time; when did it start?
  | "fraction"       // spent a half / a third…, then more
  | "doubling"       // doubles (or triples) every day
  | "write-equation";// choose the equation, then solve it

export const STORY_KINDS: readonly StoryKind[] = ["start", "two-changes", "share", "money", "time", "fraction", "doubling", "write-equation"];

const ITEMS = ["marble", "mango", "sticker", "pencil", "shell", "bead"] as const;
const SHOP = ["notebook", "pen", "mango", "ticket"] as const;
const BUYS = 6; // money.thing.0 … 5
const ACTS = 6; // time.act.0 … 5

export interface People {
  name: string;
  friend: string;
}

const items = (item: string, count: number): string => tx(`item.${item}`, { count });

export function storyText(kind: StoryKind, chain: Chain, d: Display, rand: () => number, who: People): string {
  const { name, friend } = who;
  const lines: string[] = [];
  const out = chain.output;
  switch (kind) {
    case "start":
    case "two-changes": {
      const item = pick(rand, ITEMS);
      lines.push(tx("story.had", { name, things: tx(`items.${item}`) }));
      chain.steps.forEach((s, i) => lines.push(countEvent(s, i, chain.steps.length, item, rand, who)));
      lines.push(tx("story.now", { name, amount: items(item, out) }));
      lines.push(tx("story.ask", { name, things: tx(`items.${item}`) }));
      break;
    }
    case "share": {
      const item = pick(rand, ITEMS);
      const s = chain.steps[0];
      const key = s.op === "/" ? "share.div" : "share.mul";
      lines.push(tx(key, { name, n: String(s.n), things: tx(`items.${item}`), amount: items(item, out) }));
      break;
    }
    case "money": {
      lines.push(tx("money.had", { name }));
      chain.steps.forEach((s, i) => lines.push(moneyEvent(s, i, chain.steps.length, d, rand, who)));
      lines.push(tx("money.now", { name, amount: full(out, d) }));
      lines.push(tx("money.ask", { name }));
      break;
    }
    case "fraction": {
      lines.push(tx("money.had", { name }));
      let spentPart = false;
      chain.steps.forEach((s, i) => {
        if (s.op === "keep") {
          lines.push(tx(spentPart || i > 0 ? "fraction.next" : "fraction.first", {
            name,
            part: fractionWord(s.n),
            thing: tx(`money.thing.${Math.floor(rand() * BUYS)}`),
          }));
          spentPart = true;
        } else lines.push(moneyEvent(s, i, chain.steps.length, d, rand, who));
      });
      lines.push(tx("money.left", { name, amount: full(out, d) }));
      lines.push(tx("money.ask", { name }));
      break;
    }
    case "time": {
      lines.push(tx("time.left", { name }));
      const acts = shuffleIndexes(ACTS, rand);
      chain.steps.forEach((s, i) => {
        lines.push(tx(i === 0 ? "time.first" : "time.then", { name, act: tx(`time.act.${acts[i % ACTS]}`, { friend }), dur: duration(s.n) }));
      });
      lines.push(tx("time.end", { name, time: clock(out) }));
      lines.push(tx("time.ask", { name }));
      break;
    }
    case "doubling": {
      const s = chain.steps[0];
      const what = pick(rand, ["lotus", "lily"]);
      lines.push(tx(s.n === 3 ? "grow.triple" : "grow.double", {
        things: tx(`grow.${what}`),
        day: String(chain.steps.length + 1),
        amount: plain(out, d),
      }));
      break;
    }
    case "write-equation": {
      const [a, b] = chain.steps;
      const shop = pick(rand, SHOP);
      if (a.op === "+" && b.op === "*") {
        lines.push(tx("weq.addMul", { a: String(b.n), b: full(a.n, d), total: full(out, d) }));
      } else {
        lines.push(tx(b.op === "-" ? "weq.mulSub" : "weq.mulAdd", {
          name,
          a: String(a.n),
          b: full(b.n, d),
          total: full(out, d),
          things: tx(`shop.${shop}.many`),
          thing: tx(`shop.${shop}.single`),
          extra: tx(`shop.extra.${Math.floor(rand() * 3)}`),
        }));
      }
      break;
    }
  }
  return lines.join(" ");
}

function countEvent(s: Step, i: number, count: number, item: string, rand: () => number, who: People): string {
  const variant = Math.floor(rand() * 2);
  const key = s.op === "+" ? `event.add.${variant}` : `event.sub.${variant}`;
  return tx(key, { name: who.name, friend: who.friend, amount: items(item, s.n), then: tx(i === 0 && count > 1 ? "word.first" : "word.then") });
}

function moneyEvent(s: Step, i: number, count: number, d: Display, rand: () => number, who: People): string {
  const key = s.op === "+" ? `money.add.${Math.floor(rand() * 2)}` : "money.spend";
  return tx(key, {
    name: who.name,
    friend: who.friend,
    amount: full(s.n, d),
    thing: tx(`money.thing.${Math.floor(rand() * BUYS)}`),
    then: tx(i === 0 && count > 1 ? "word.first" : "word.then"),
  });
}

function shuffleIndexes(n: number, rand: () => number): number[] {
  const out = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
