import { pictureOf, type CutShape, type Drafts, type Whole } from "./draft";
import { nameOf, words } from "./say";

const PAINTS = ["red", "blue", "green", "purple", "orange"];
const WHOLES: Whole[] = ["square", "rectangle", "circle", "house"];
/** How far each shape turns and still looks turned. */
const TURNS: Record<string, number[]> = { triangle: [90, 180, 270], square: [30, 45], rectangle: [45, 90, 135] };

const ROLL = ["ball", "orange", "sphere-red", "cylinder-blue"];
const STAY = ["cube-green", "dice", "gift", "book"];
/** The one flat face a child can plainly see. */
const FACES: Record<string, "circle" | "square"> = { can: "circle", "cylinder-red": "circle", drum: "circle", dice: "square", "cube-green": "square", gift: "square" };

const KINDS = [["dog", "cat", "rabbit", "duck", "frog"], ["apple", "orange", "banana", "mango", "pizza"], ["ball", "kite", "drum", "yo-yo", "balloon"], ["hat", "shoe", "sock", "umbrella"]];
const PATTERNS = ["AB", "AAB", "ABB", "ABC"];

export const moves = { ROLL, STAY };

/** Units 8 and 9: shapes, patterns and graphs. */
export const SHAPES_AND_PATTERNS = {
  sides: ({ mix }) => {
    const n = mix.pick("sides", ["3", "4", "0"] as const, 2);
    const four = mix.pick("four", ["square", "rectangle"], 1);
    const names = { "3": "triangle", "4": four, "0": "circle" };
    const paints = mix.shuffle(PAINTS);
    const options = [names[n], ...Object.values(names).filter((s) => s !== names[n])].map((s, i) => `${s}-${paints[i]}`);
    return { bare: true, about: "", line: words.sides[n], options, draw: pictureOf };
  },
  turned: ({ mix }) => {
    const shape = mix.pick("turned", Object.keys(TURNS), 2);
    const [asked, ...paints] = mix.shuffle(PAINTS);
    const options = [shape, ...Object.keys(TURNS).filter((s) => s !== shape)];
    const turns = options.map((s) => mix.pick(`turn-${s}`, TURNS[s], 0));
    return {
      about: shape, model: pictureOf(`${shape}-${asked}`), options,
      draw: (s) => ({ kind: "picture", name: `${s}-${paints[options.indexOf(s)]}`, turn: turns[options.indexOf(s)] }),
    };
  },
  compose: ({ mix }) => {
    const whole = mix.pick("whole", WHOLES, 3);
    return { items: [whole], about: whole, options: [whole, ...mix.shuffle(WHOLES.filter((w) => w !== whole)).slice(0, 2)], draw: (of) => ({ kind: "pieces", of: of as Whole }) };
  },
  "solid-move": ({ mix }) => ({ bare: true, about: "", options: [mix.pick("roll", ROLL), ...mix.shuffle(STAY).slice(0, 2)], draw: pictureOf }),
  "flat-faces": ({ mix }) => {
    const solid = mix.pick("solid", Object.keys(FACES));
    const face = FACES[solid], paint = mix.pick("paint", PAINTS);
    return { about: solid, model: pictureOf(solid), options: [face, face === "circle" ? "square" : "circle", "triangle"], draw: (s) => pictureOf(`${s}-${paint}`) };
  },
  halves: ({ mix, step }) => {
    const shape = mix.pick<CutShape>("cut", ["circle", "square", "rectangle"], 2);
    // Easy to see at first, then closer to the middle.
    const off = [0.26, 0.22, 0.17][step - 1];
    const at: Record<string, number> = { "two equal parts": 0.5, "small part first": 0.5 - off, "big part first": 0.5 + off };
    return { bare: true, about: "", options: Object.keys(at), draw: (key) => ({ kind: "cut", shape, at: at[key] }) };
  },
  pattern: ({ mix, step }) => {
    const unit = [...mix.pick("unit", PATTERNS.slice(0, step + 1), 1)];
    const things = mix.shuffle(mix.pick("kind", KINDS, 1));
    const row = Array.from({ length: 7 }, (_, i) => things["ABC".indexOf(unit[i % unit.length])]);
    const answer = row[6];
    const others = [...new Set([...row, ...things])].filter((t) => t !== answer).slice(0, 2);
    return { items: [...row.slice(0, 6), "?"], about: row.slice(0, 6).map(nameOf).join(", "), options: [answer, ...others], draw: pictureOf };
  },
  fix: ({ mix }) => {
    const unit = mix.shuffle(mix.pick("kind", KINDS, 1)).slice(0, 3);
    // Three rows of the same three, so two good rows show what the third should be.
    const places = Array.from({ length: 9 }, (_, i) => `place ${i + 1}`);
    const wrong = mix.pick("wrong", places);
    const at = places.indexOf(wrong);
    const swap = mix.pick("swap", unit.filter((_, i) => i !== at % 3), 0);
    return {
      bare: true, about: "", inOrder: places, options: [wrong, ...places.filter((p) => p !== wrong)],
      draw: (p) => pictureOf(p === wrong ? swap : unit[places.indexOf(p) % 3]),
    };
  },
  "two-rules": ({ mix }) => {
    const rule = mix.pick("rule", Object.keys(words.two) as (keyof typeof words.two)[]);
    const [paint, shape] = rule.split(" ");
    const otherPaint = mix.pick("paint", PAINTS.filter((p) => p !== paint)), otherShape = mix.pick("shape", ["circle", "square", "triangle"].filter((s) => s !== shape));
    const names: Record<string, string> = {
      [`${rule} 1`]: `${shape}-${paint}`, [`${rule} 2`]: `${shape}-${paint}`,
      [`${paint} ${otherShape}`]: `${otherShape}-${paint}`, [`${otherPaint} ${shape}`]: `${shape}-${otherPaint}`,
    };
    return { bare: true, about: "", rights: 2, line: words.two[rule], options: Object.keys(names), draw: (key) => pictureOf(names[key]) };
  },
  belong: ({ mix }) => {
    const [many, one] = mix.shuffle(KINDS);
    return { bare: true, about: "", options: [mix.pick("one", one), ...mix.shuffle(many).slice(0, 3)], draw: pictureOf };
  },
} satisfies Drafts;
