import { count, groupOf, near, pictureOf, type Drafts } from "./draft";
import { words } from "./say";

export const FRUIT = ["apple", "orange", "mango"] as const;
/** Three pictures of one thing changing. */
export const STORIES = [["egg", "egg-cracked", "chick"], ["apple", "apple-bitten", "apple-core"], ["flower-small", "flower-middle", "flower-big"]];
/** How many cups fill each, big to small. */
const JUGS: Record<string, number> = { bucket: 6, jar: 4, bowl: 2 };
const WEIGHED = ["gift", "jar", "ball", "can", "drum", "bucket", "clock", "book"];
export const TOYS = ["ball", "kite", "drum", "yo-yo", "car"];

/** Unit 10, and reading a graph. */
export const EVERYDAY = {
  "read-graph": (t) => {
    const counts = t.mix.shuffle([1, 2, 3, 4, 5]).slice(0, 3);
    const ask = t.mix.pick("read", Object.keys(words.read) as (keyof typeof words.read)[]);
    const items = counts.map(String), line = words.read[ask], about = "A graph of apples, oranges and mangoes";
    if (ask !== "most" && ask !== "fewest") return { items, line, about, options: near(counts[FRUIT.indexOf(ask)], t, 0, 6) };
    const right = FRUIT[counts.indexOf(ask === "most" ? Math.max(...counts) : Math.min(...counts))];
    return { items, line, about, options: [right, ...FRUIT.filter((f) => f !== right)], draw: pictureOf };
  },
  measure: (t) => count(t.pick(3, 5 + t.step), "A pencil and a row of blocks", t, 1, 10),
  // Which one is heavy cannot be guessed from the thing itself: the seesaw says.
  heavier: ({ mix }) => {
    const [left, right] = mix.shuffle(WEIGHED);
    const ask = mix.pick("weigh", ["heavier", "lighter"] as const, 1), down = mix.pick("down", ["left", "right"], 0);
    const heavy = down === "left" ? left : right, light = down === "left" ? right : left;
    return { items: [left, right, down], line: words.weigh[ask], about: `A seesaw, ${down} side down`, options: ask === "heavier" ? [heavy, light] : [light, heavy], draw: pictureOf };
  },
  holds: ({ mix }) => {
    const pair = mix.pick("jugs", [["bucket", "jar"], ["bucket", "bowl"], ["jar", "bowl"]], 1);
    return { items: mix.shuffle(pair).flatMap((jug) => [jug, String(JUGS[jug])]), about: "How many cups fill each one", options: pair, draw: pictureOf };
  },
  "order-day": ({ mix }) => ({ bare: true, about: "", options: mix.pick("story", STORIES, 2), draw: pictureOf }),
  clock: (t) => ({ ...count(t.pick(1, 12), "A clock", t, 1, 12) }),
  coins: ({ mix }) => {
    const all = Object.keys(words.money) as (keyof typeof words.money)[];
    const right = mix.pick("money", all);
    const same = all.filter((k) => k !== right && k.startsWith("note") === right.startsWith("note"));
    return { bare: true, about: "", line: words.money[right], options: [right, ...mix.shuffle(same).slice(0, 2)], draw: pictureOf };
  },
  pay: (t) => { const n = t.pick(2, 5 + t.step); return { ...count(n, `Price ${n}`, t, 1, 10), items: [t.mix.pick("toy", TOYS)], draw: groupOf("counter", 10) }; },
} satisfies Drafts;
