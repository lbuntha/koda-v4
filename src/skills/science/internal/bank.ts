/**
 * Wonder Lab, Grades 1 and 2 — the facts, as data.
 *
 * Every word a child reads lives in `locales/<lang>.json` under the same ids,
 * so this file holds only shape: which picture, which choices, which answer.
 * `science.content.test.ts` checks the shape; the words were written against
 * the sources named on each set, and a set's standard is the NGSS performance
 * expectation it assesses (lessons.json carries the codes).
 *
 * Wrong choices are chosen on purpose. Each one is either plainly wrong for a
 * six-year-old to rule out, or a misconception children really hold ("the Moon
 * makes its own light", "a fish does not need air", "a tadpole is a fish"). A
 * misconception choice carries its own explanation (`no.<choice>` in the
 * locale), so a wrong tap teaches the specific thing that was wrong.
 */

export type PickSetId =
  | "needs"
  | "senses"
  | "plantparts"
  | "animalparts"
  | "young"
  | "care"
  | "sound"
  | "see"
  | "sky"
  | "seasons"
  /* Grade 2 */
  | "g2-props"
  | "g2-materials"
  | "g2-plantneeds"
  | "g2-seeds"
  | "g2-bees"
  | "g2-water"
  | "g2-map"
  | "g2-erosion";

export interface Choice {
  id: string;
  /** A picture id from `activities/pics.tsx`; text-only when absent. */
  pic?: string;
}

export interface PickItem {
  id: string;
  /** The picture the question is about. */
  pic?: string;
  choices: Choice[];
  answer: string;
  /** Wrong choices that have their own explanation in the locale. */
  explained?: string[];
}

const c = (id: string, pic?: string): Choice => (pic ? { id, pic } : { id });
const part = (id: string): Choice => ({ id, pic: `plant-${id}` });

export const PICK_SETS: Record<PickSetId, PickItem[]> = {
  /* What living things need — NGSS K-LS1-1. */
  needs: [
    { id: "dry-plant", pic: "plant-dry", choices: [c("water", "water"), c("dark", "night"), c("blanket", "blanket")], answer: "water", explained: ["dark"] },
    { id: "plant-food", pic: "sun", choices: [c("sunlight", "sun"), c("rice", "rice-bowl"), c("milk", "milk")], answer: "sunlight", explained: ["rice", "milk"] },
    { id: "fish-air", pic: "fish", choices: [c("yes"), c("no")], answer: "yes", explained: ["no"] },
    { id: "no-food", choices: [c("cat", "cat"), c("hen", "hen"), c("child", "child"), c("robot", "robot")], answer: "robot", explained: ["cat", "hen", "child"] },
    { id: "rice-water", pic: "rice-field", choices: [c("grow"), c("white"), c("shade")], answer: "grow", explained: ["white"] },
    { id: "puppy", pic: "dog", choices: [c("all"), c("sun"), c("toys")], answer: "all", explained: ["sun"] },
  ],

  /* The five senses and keeping them safe — Cambodian Grade 1 science and health. */
  senses: [
    { id: "hear", pic: "rooster", choices: [c("ear", "ear"), c("eye", "eye"), c("nose", "nose")], answer: "ear" },
    { id: "smell", pic: "durian", choices: [c("nose", "nose"), c("ear", "ear"), c("hand", "hand")], answer: "nose" },
    { id: "taste", pic: "mango-green", choices: [c("tongue", "tongue"), c("eye", "eye"), c("ear", "ear")], answer: "tongue" },
    { id: "see", pic: "rainbow", choices: [c("eye", "eye"), c("nose", "nose"), c("tongue", "tongue")], answer: "eye" },
    { id: "feel", pic: "ice", choices: [c("hand", "hand"), c("ear", "ear"), c("eye", "eye")], answer: "hand" },
    { id: "sun-safe", pic: "sun", choices: [c("no"), c("yes")], answer: "no", explained: ["yes"] },
    { id: "smoke", pic: "smoke", choices: [c("tell"), c("sleep")], answer: "tell", explained: ["sleep"] },
  ],

  /* Plant parts and what they do — NGSS 1-LS1-1. */
  plantparts: [
    { id: "water", choices: [part("root"), part("leaf"), part("flower")], answer: "root", explained: ["leaf"] },
    { id: "hold", choices: [part("stem"), part("flower"), part("leaf")], answer: "stem" },
    { id: "food", choices: [part("leaf"), part("root"), part("seed")], answer: "leaf", explained: ["root"] },
    { id: "fruit", choices: [part("flower"), part("root"), part("leaf")], answer: "flower" },
    { id: "new-tree", pic: "mango", choices: [part("seed"), part("leaf"), part("root")], answer: "seed" },
    { id: "lotus", pic: "lotus", choices: [part("root"), part("flower"), part("leaf")], answer: "root" },
  ],

  /* Animal body parts and what they are for — NGSS 1-LS1-1. */
  animalparts: [
    { id: "fish", pic: "fish", choices: [c("fins"), c("gills"), c("scales")], answer: "fins", explained: ["gills", "scales"] },
    { id: "bird", pic: "bird", choices: [c("wings"), c("beak"), c("feet")], answer: "wings", explained: ["beak"] },
    { id: "turtle", pic: "turtle", choices: [c("shell"), c("tail"), c("eyes")], answer: "shell" },
    { id: "duck", pic: "duck", choices: [c("webbed"), c("beak"), c("eyes")], answer: "webbed" },
    { id: "elephant", pic: "elephant", choices: [c("trunk"), c("ears"), c("tail")], answer: "trunk" },
    { id: "rabbit", pic: "rabbit", choices: [c("hear"), c("fly"), c("swim")], answer: "hear" },
  ],

  /* Young are like, but not exactly like, their parents — NGSS 1-LS3-1. */
  young: [
    { id: "tadpole", pic: "tadpole", choices: [c("frog", "frog"), c("fish", "fish"), c("bird", "bird")], answer: "frog", explained: ["fish"] },
    { id: "chick", pic: "chick", choices: [c("hen", "hen"), c("duck", "duck"), c("cat", "cat")], answer: "hen", explained: ["duck"] },
    { id: "caterpillar", pic: "caterpillar", choices: [c("butterfly", "butterfly"), c("snail", "snail"), c("bird", "bird")], answer: "butterfly" },
    { id: "kittens", pic: "kittens", choices: [c("alike"), c("same"), c("different")], answer: "alike", explained: ["same"] },
    { id: "mango-seed", pic: "seed", choices: [c("mango", "mango-tree"), c("banana", "banana-tree"), c("coconut", "coconut-tree")], answer: "mango" },
    { id: "puppies", pic: "puppies", choices: [c("can"), c("never")], answer: "can", explained: ["never"] },
  ],

  /* How parents help their young survive — NGSS 1-LS1-2. */
  care: [
    { id: "hen-eggs", pic: "hen-nest", choices: [c("warm"), c("break"), c("sleep")], answer: "warm" },
    { id: "bird-feed", pic: "nest", choices: [c("food"), c("away"), c("sing")], answer: "food" },
    { id: "cat-carry", pic: "cat-carry", choices: [c("safe"), c("play"), c("clean")], answer: "safe" },
    { id: "baby-cry", pic: "baby", choices: [c("needs"), c("leave")], answer: "needs", explained: ["leave"] },
    { id: "ducklings", pic: "ducklings", choices: [c("learn"), c("lost"), c("race")], answer: "learn" },
    { id: "crocodile", pic: "crocodile", choices: [c("guard"), c("more"), c("sun")], answer: "guard" },
  ],

  /* Sound is made by vibration, and sound makes things vibrate — NGSS 1-PS4-1. */
  sound: [
    { id: "hum", pic: "throat", choices: [c("shake"), c("hot"), c("nothing")], answer: "shake" },
    { id: "drum", pic: "drum", choices: [c("shakes"), c("melts"), c("still")], answer: "shakes", explained: ["still"] },
    { id: "bell", pic: "bell", choices: [c("stops"), c("louder"), c("same")], answer: "stops", explained: ["same"] },
    { id: "rice", pic: "drum-rice", choices: [c("jump"), c("grow"), c("melt")], answer: "jump" },
    { id: "harder", pic: "drum", choices: [c("louder"), c("quieter"), c("same")], answer: "louder", explained: ["quieter"] },
    { id: "string", pic: "guitar", choices: [c("stops"), c("look"), c("never")], answer: "stops", explained: ["never"] },
  ],

  /* We see only when there is light; light passes, bounces or is blocked — NGSS 1-PS4-2, 1-PS4-3. */
  see: [
    { id: "cave", pic: "cave", choices: [c("no"), c("yes")], answer: "no", explained: ["yes"] },
    { id: "moon", pic: "moon", choices: [c("sun"), c("own"), c("lamp")], answer: "sun", explained: ["own", "lamp"] },
    { id: "shadow", pic: "shadow-midday", choices: [c("block"), c("water"), c("wind")], answer: "block", explained: ["water"] },
    { id: "mirror", pic: "mirror", choices: [c("bounce"), c("through"), c("gone")], answer: "bounce", explained: ["through"] },
    { id: "dark-room", pic: "night", choices: [c("light"), c("close"), c("quiet")], answer: "light" },
    { id: "cat-dark", pic: "cat", choices: [c("no"), c("yes")], answer: "no", explained: ["yes"] },
  ],

  /* Patterns of the Sun, Moon and stars — NGSS 1-ESS1-1. */
  sky: [
    { id: "rise", pic: "sunrise", choices: [c("east"), c("west")], answer: "east" },
    { id: "set", pic: "sunset", choices: [c("west"), c("east")], answer: "west" },
    { id: "high", pic: "midday", choices: [c("midday"), c("morning"), c("evening")], answer: "midday" },
    { id: "stars", pic: "stars", choices: [c("bright"), c("away"), c("sleep")], answer: "bright", explained: ["away", "sleep"] },
    { id: "day-moon", pic: "day-moon", choices: [c("yes"), c("no")], answer: "yes", explained: ["no"] },
    { id: "short-shadow", pic: "shadow-midday", choices: [c("midday"), c("morning"), c("evening")], answer: "midday" },
    { id: "moon-shape", pic: "moon-half", choices: [c("changes"), c("round")], answer: "changes", explained: ["round"] },
  ],

  /* Weather and seasons in Cambodia (K-ESS2-1); daylight through the year (1-ESS1-2). */
  seasons: [
    { id: "rainy", pic: "rain", choices: [c("may"), c("dec"), c("never")], answer: "may" },
    { id: "dry", pic: "sun", choices: [c("jan"), c("aug"), c("sep")], answer: "jan" },
    { id: "rice", pic: "rice-field", choices: [c("rains"), c("dry")], answer: "rains", explained: ["dry"] },
    { id: "storm", pic: "storm", choices: [c("inside"), c("tree"), c("river")], answer: "inside", explained: ["tree", "river"] },
    { id: "long-day", pic: "sunset", choices: [c("june"), c("december")], answer: "june" },
    { id: "cool", pic: "sun", choices: [c("shade"), c("coat")], answer: "shade" },
  ],
  /* ---------- Grade 2 (ages 7–8). Standards per lesson in lessons.json (NGSS 2-PS1, 2-LS2, 2-LS4, 2-ESS1, 2-ESS2). ---------- */
  "g2-props": [
    { id: "float", choices: [c("coconut", "coconut"), c("rock", "rock"), c("spoon", "spoon")], answer: "coconut" },
    { id: "hard", choices: [c("rock", "rock"), c("sponge", "sponge"), c("cloth", "krama")], answer: "rock" },
    { id: "stretch", choices: [c("band", "rubber-band"), c("cup", "cup"), c("rock", "rock")], answer: "band", explained: ["cup"] },
    { id: "rain", choices: [c("raincoat", "raincoat"), c("paper", "paper"), c("cloth", "krama")], answer: "raincoat", explained: ["paper", "cloth"] },
    { id: "rough", choices: [c("durian", "durian"), c("mirror", "mirror"), c("spoon", "spoon")], answer: "durian" },
    { id: "log", choices: [c("log", "log"), c("stone", "rock")], answer: "log", explained: ["stone"] },
    { id: "soak", choices: [c("sponge", "sponge"), c("spoon", "spoon"), c("rock", "rock")], answer: "sponge" },
  ],
  "g2-materials": [
    { id: "pot", pic: "pot", choices: [c("metal"), c("plastic"), c("paper")], answer: "metal", explained: ["plastic", "paper"] },
    { id: "boat", pic: "boat", choices: [c("wood"), c("stone"), c("paper")], answer: "wood", explained: ["stone", "paper"] },
    { id: "dry", pic: "krama", choices: [c("cotton"), c("plastic"), c("metal")], answer: "cotton", explained: ["plastic"] },
    { id: "window", pic: "window", choices: [c("glass"), c("wood"), c("brick")], answer: "glass", explained: ["wood", "brick"] },
    { id: "roof", pic: "house", choices: [c("metal"), c("cloth"), c("paper")], answer: "metal", explained: ["cloth", "paper"] },
    { id: "stilts", pic: "stilt-house", choices: [c("wood"), c("cardboard"), c("leaves")], answer: "wood", explained: ["cardboard", "leaves"] },
    { id: "spoon", pic: "soup", choices: [c("wood", "wooden-spoon"), c("metal", "spoon")], answer: "wood", explained: ["metal"] },
  ],
  "g2-plantneeds": [
    { id: "light", pic: "plants-light", choices: [c("sun"), c("box")], answer: "sun", explained: ["box"] },
    { id: "water", pic: "watering-can", choices: [c("watered"), c("dry")], answer: "watered", explained: ["dry"] },
    { id: "fair", pic: "plants-light", choices: [c("same"), c("nothing")], answer: "same", explained: ["nothing"] },
    { id: "dark", pic: "cupboard", choices: [c("pale"), c("green")], answer: "pale", explained: ["green"] },
    { id: "lean", pic: "plant-window", choices: [c("toward"), c("away")], answer: "toward", explained: ["away"] },
    { id: "rice", pic: "rice-field", choices: [c("field"), c("shed"), c("sand")], answer: "field", explained: ["shed", "sand"] },
    { id: "air", pic: "pot-plant", choices: [c("yes"), c("no")], answer: "yes", explained: ["no"] },
  ],
  "g2-seeds": [
    { id: "coconut", pic: "coconut-sea", choices: [c("water"), c("wind"), c("fur")], answer: "water", explained: ["wind"] },
    { id: "hooks", pic: "burr", choices: [c("fur"), c("water"), c("wind")], answer: "fur" },
    { id: "kapok", pic: "kapok", choices: [c("wind"), c("fur"), c("water")], answer: "wind" },
    { id: "wings", pic: "winged-seed", choices: [c("spin"), c("walk"), c("swim")], answer: "spin" },
    { id: "bird", pic: "bird-fruit", choices: [c("drop"), c("gone")], answer: "drop", explained: ["gone"] },
    { id: "pod", pic: "pod", choices: [c("thrown"), c("stay")], answer: "thrown", explained: ["stay"] },
    { id: "why-far", pic: "mango-tree", choices: [c("room"), c("sleep"), c("cold")], answer: "room" },
  ],
  "g2-bees": [
    { id: "visit", pic: "bee-flower", choices: [c("nectar"), c("sleep"), c("sting")], answer: "nectar" },
    { id: "pollen", pic: "bee-pollen", choices: [c("pollen"), c("mud"), c("sand")], answer: "pollen" },
    { id: "fruit", pic: "flower", choices: [c("fruit"), c("roots"), c("petals")], answer: "fruit" },
    { id: "no-bees", pic: "mango-tree", choices: [c("fewer"), c("more")], answer: "fewer", explained: ["more"] },
    { id: "helpers", choices: [c("butterfly", "butterfly"), c("rock", "rock"), c("car", "car")], answer: "butterfly" },
    { id: "store", pic: "hive", choices: [c("comb"), c("ground"), c("flower")], answer: "comb" },
    { id: "safe", pic: "bee", choices: [c("calm"), c("hit")], answer: "calm", explained: ["hit"] },
  ],
  "g2-water": [
    { id: "ice", pic: "ice", choices: [c("solid"), c("liquid"), c("gas")], answer: "solid", explained: ["liquid"] },
    { id: "river", pic: "river", choices: [c("liquid"), c("solid"), c("gas")], answer: "liquid" },
    { id: "melt", pic: "ice-sun", choices: [c("melts"), c("gone"), c("stone")], answer: "melts", explained: ["gone"] },
    { id: "freeze", pic: "freezer", choices: [c("cold"), c("hot")], answer: "cold", explained: ["hot"] },
    { id: "ocean", pic: "globe", choices: [c("oceans"), c("rivers"), c("clouds")], answer: "oceans", explained: ["rivers", "clouds"] },
    { id: "cloud", pic: "cloud", choices: [c("drops"), c("cotton"), c("smoke")], answer: "drops", explained: ["cotton"] },
    { id: "snow", pic: "snow-mountain", choices: [c("snow"), c("hot")], answer: "snow", explained: ["hot"] },
  ],
  "g2-map": [
    { id: "lake", pic: "lake", choices: [c("lake"), c("river"), c("sea")], answer: "lake" },
    { id: "river", pic: "river", choices: [c("river"), c("lake"), c("island")], answer: "river" },
    { id: "mountain", pic: "mountain", choices: [c("mountains"), c("plain"), c("lake")], answer: "mountains" },
    { id: "sea", pic: "sea", choices: [c("sea"), c("lake"), c("river")], answer: "sea" },
    { id: "island", pic: "island", choices: [c("island"), c("lake"), c("mountain")], answer: "island" },
    { id: "plain", pic: "rice-field", choices: [c("plain"), c("mountain"), c("island")], answer: "plain" },
    { id: "salty", pic: "glass-water", choices: [c("sea"), c("lake"), c("river")], answer: "sea", explained: ["lake", "river"] },
    { id: "map", pic: "map", choices: [c("water"), c("land"), c("roads")], answer: "water" },
  ],
  "g2-erosion": [
    { id: "bank", pic: "riverbank", choices: [c("plant"), c("cut")], answer: "plant", explained: ["cut"] },
    { id: "roots", pic: "roots", choices: [c("hold"), c("eat")], answer: "hold", explained: ["eat"] },
    { id: "bare", pic: "hill-rain", choices: [c("washes"), c("nothing")], answer: "washes", explained: ["nothing"] },
    { id: "wind", pic: "windbreak", choices: [c("trees"), c("dig")], answer: "trees", explained: ["dig"] },
    { id: "sandbags", pic: "sandbags", choices: [c("block"), c("bigger")], answer: "block" },
    { id: "rocks", pic: "rock-wall", choices: [c("protect"), c("warm")], answer: "protect" },
    { id: "mangrove", pic: "mangrove", choices: [c("slow"), c("bigger")], answer: "slow", explained: ["bigger"] },
  ],
};

/* -------------------------------------------------------------------------- */
/* Sorting                                                                     */
/* -------------------------------------------------------------------------- */

export type SortSetId = "living" | "lightsource" | "lightpath" | "g2-states" | "g2-heat" | "g2-habitats" | "g2-changes";

export interface SortSet {
  bins: Choice[];
  items: { id: string; pic: string; bin: string }[];
}

export const SORT_SETS: Record<SortSetId, SortSet> = {
  /* Living or not living — the idea under K-LS1-1: living things need food and water, grow, and have young. */
  living: {
    bins: [c("living", "sprout"), c("not", "rock")],
    items: [
      { id: "dog", pic: "dog", bin: "living" },
      { id: "car", pic: "car", bin: "not" },
      { id: "tree", pic: "tree", bin: "living" },
      { id: "ball", pic: "ball", bin: "not" },
      { id: "fish", pic: "fish", bin: "living" },
      { id: "robot", pic: "robot", bin: "not" },
      { id: "flower", pic: "flower", bin: "living" },
      { id: "rock", pic: "rock", bin: "not" },
      { id: "snail", pic: "snail", bin: "living" },
      { id: "book", pic: "book", bin: "not" },
      { id: "rice", pic: "rice-plant", bin: "living" },
      { id: "cup", pic: "cup", bin: "not" },
    ],
  },

  /* Makes its own light, or does not — supports 1-PS4-2 (we see by light from a source). */
  lightsource: {
    bins: [c("makes", "lamp"), c("none", "book")],
    items: [
      { id: "sun", pic: "sun", bin: "makes" },
      { id: "moon", pic: "moon", bin: "none" },
      { id: "lamp", pic: "lamp", bin: "makes" },
      { id: "mirror", pic: "mirror", bin: "none" },
      { id: "candle", pic: "candle", bin: "makes" },
      { id: "spoon", pic: "spoon", bin: "none" },
      { id: "torch", pic: "torch", bin: "makes" },
      { id: "book", pic: "book", bin: "none" },
      { id: "firefly", pic: "firefly", bin: "makes" },
      { id: "rock", pic: "rock", bin: "none" },
    ],
  },

  /* Light through materials: see-through, some light, blocks light — NGSS 1-PS4-3. */
  lightpath: {
    bins: [c("clear", "window"), c("some", "paper"), c("blocks", "door")],
    items: [
      { id: "window", pic: "window", bin: "clear" },
      { id: "paper", pic: "paper", bin: "some" },
      { id: "door", pic: "door", bin: "blocks" },
      { id: "glass", pic: "glass-water", bin: "clear" },
      { id: "cloth", pic: "cloth", bin: "some" },
      { id: "pot", pic: "pot", bin: "blocks" },
      { id: "bottle", pic: "bottle", bin: "clear" },
      { id: "bag", pic: "bag", bin: "some" },
      { id: "wall", pic: "wall", bin: "blocks" },
      { id: "book", pic: "book", bin: "blocks" },
    ],
  },
  /* ---------- Grade 2 (ages 7–8). Standards per lesson in lessons.json (NGSS 2-PS1, 2-LS2, 2-LS4, 2-ESS1, 2-ESS2). ---------- */
  "g2-states": {
    bins: [c("solid", "rock"), c("liquid", "glass-water"), c("gas", "balloon")],
    items: [
      { id: "rock", pic: "rock", bin: "solid" },
      { id: "water", pic: "glass-water", bin: "liquid" },
      { id: "balloon", pic: "balloon", bin: "gas" },
      { id: "ice", pic: "ice", bin: "solid" },
      { id: "milk", pic: "milk", bin: "liquid" },
      { id: "tyre", pic: "tyre", bin: "gas" },
      { id: "spoon", pic: "spoon", bin: "solid" },
      { id: "oil", pic: "oil", bin: "liquid" },
      { id: "wind", pic: "wind", bin: "gas" },
      { id: "book", pic: "book", bin: "solid" },
      { id: "rain", pic: "rain", bin: "liquid" },
      { id: "bubbles", pic: "soda", bin: "gas" },
    ],
  },
  "g2-heat": {
    bins: [c("back", "cycle"), c("never", "one-way")],
    items: [
      { id: "ice", pic: "ice-melt", bin: "back" },
      { id: "egg", pic: "egg-fried", bin: "never" },
      { id: "wax", pic: "candle", bin: "back" },
      { id: "wood", pic: "ash", bin: "never" },
      { id: "chocolate", pic: "chocolate", bin: "back" },
      { id: "rice", pic: "rice-bowl", bin: "never" },
      { id: "freeze", pic: "ice-tray", bin: "back" },
      { id: "popcorn", pic: "popcorn", bin: "never" },
    ],
  },
  "g2-habitats": {
    bins: [c("forest", "tree"), c("fresh", "river"), c("sea", "sea")],
    items: [
      { id: "gibbon", pic: "gibbon", bin: "forest" },
      { id: "catfish", pic: "catfish", bin: "fresh" },
      { id: "starfish", pic: "starfish", bin: "sea" },
      { id: "hornbill", pic: "hornbill", bin: "forest" },
      { id: "snakehead", pic: "snakehead", bin: "fresh" },
      { id: "coral", pic: "coral", bin: "sea" },
      { id: "elephant", pic: "elephant", bin: "forest" },
      { id: "crocodile", pic: "crocodile", bin: "fresh" },
      { id: "turtle", pic: "sea-turtle", bin: "sea" },
      { id: "bear", pic: "sun-bear", bin: "forest" },
      { id: "lotus", pic: "lotus", bin: "fresh" },
      { id: "octopus", pic: "octopus", bin: "sea" },
    ],
  },
  "g2-changes": {
    bins: [c("fast", "storm"), c("slow", "snail")],
    items: [
      { id: "flood", pic: "flood", bin: "fast" },
      { id: "river", pic: "river-bend", bin: "slow" },
      { id: "landslide", pic: "landslide", bin: "fast" },
      { id: "stone", pic: "temple-stone", bin: "slow" },
      { id: "storm", pic: "tree-fallen", bin: "fast" },
      { id: "cave", pic: "cave", bin: "slow" },
      { id: "volcano", pic: "volcano", bin: "fast" },
      { id: "mountain", pic: "mountain", bin: "slow" },
    ],
  },
};

/* -------------------------------------------------------------------------- */
/* Putting in order                                                            */
/* -------------------------------------------------------------------------- */

export type OrderSetId = "growth" | "sky" | "g2-build" | "g2-pollen";

export interface OrderSeq {
  id: string;
  /** Steps in their true order. Each step's picture id is `<seq>-<step>`. */
  steps: string[];
}

export const ORDER_SETS: Record<OrderSetId, OrderSeq[]> = {
  /* How living things grow and change — NGSS 1-LS3-1 (young become like their parents). */
  growth: [
    { id: "mango", steps: ["seed", "sprout", "young", "fruit"] },
    { id: "chicken", steps: ["egg", "chick", "hen"] },
    { id: "frog", steps: ["eggs", "tadpole", "froglet", "frog"] },
    { id: "butterfly", steps: ["egg", "caterpillar", "chrysalis", "butterfly"] },
    { id: "person", steps: ["baby", "child", "adult"] },
    { id: "rice", steps: ["seedling", "green", "golden", "harvest"] },
  ],
  /* The Sun's daily path, the Moon growing, shadows through the day — NGSS 1-ESS1-1. */
  sky: [
    { id: "sun", steps: ["sunrise", "midday", "sunset", "night"] },
    { id: "moon", steps: ["crescent", "half", "full"] },
    { id: "shadow", steps: ["morning", "midday", "evening"] },
  ],
  /* ---------- Grade 2 (ages 7–8). Standards per lesson in lessons.json (NGSS 2-PS1, 2-LS2, 2-LS4, 2-ESS1, 2-ESS2). ---------- */
  "g2-build": [
    { id: "house", steps: ["bricks", "wall", "house"] },
    { id: "mat", steps: ["reeds", "weave", "mat"] },
    { id: "krama", steps: ["cotton", "thread", "krama"] },
    { id: "blocks", steps: ["house", "apart", "boat"] },
  ],
  "g2-pollen": [
    { id: "mango", steps: ["blossom", "visit", "small", "ripe"] },
    { id: "bee", steps: ["egg", "larva", "pupa", "adult"] },
    { id: "honey", steps: ["flower", "sip", "hive", "honey"] },
  ],
};
